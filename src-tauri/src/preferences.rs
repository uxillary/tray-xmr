//! Application behaviour only. Mining setup and consent are never read or changed here.
use serde::{Deserialize, Serialize};
use std::{path::PathBuf, sync::Mutex};
use tauri::Manager;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub enum CloseBehaviour {
    #[default]
    Tray,
    Quit,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default, deny_unknown_fields)]
pub struct Preferences {
    pub version: u32,
    pub remember_window: bool,
    pub minimise_to_tray: bool,
    pub close_behaviour: CloseBehaviour,
}
impl Default for Preferences {
    fn default() -> Self {
        Self {
            version: 1,
            remember_window: false,
            minimise_to_tray: false,
            close_behaviour: CloseBehaviour::Tray,
        }
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Geometry {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    maximized: bool,
}
impl Geometry {
    fn valid(&self) -> bool {
        (820..=32768).contains(&self.width) && (640..=32768).contains(&self.height)
    }
    fn visible(&self, x: i32, y: i32, width: u32, height: u32) -> bool {
        let sx = i64::from(self.x);
        let sy = i64::from(self.y);
        sx >= i64::from(x)
            && sy >= i64::from(y)
            && sx + i64::from(self.width) <= i64::from(x) + i64::from(width)
            && sy + i64::from(self.height) <= i64::from(y) + i64::from(height)
    }
}
#[derive(Default, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Saved {
    preferences: Preferences,
    geometry: Option<Geometry>,
}
pub struct Store {
    path: PathBuf,
    saved: Saved,
    error: Option<String>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    preferences: Preferences,
    storage_error: Option<String>,
}
impl Store {
    pub fn load(path: PathBuf) -> Self {
        let (saved, error) = match std::fs::read(&path) {
            Ok(bytes) => match serde_json::from_slice::<Saved>(&bytes) {
                Ok(saved) if saved.preferences.version == 1 => (saved, None),
                _ => (
                    Saved::default(),
                    Some(
                        "Application preferences could not be read; safe defaults are in use."
                            .into(),
                    ),
                ),
            },
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => (Saved::default(), None),
            Err(_) => (
                Saved::default(),
                Some("Application preferences could not be read; safe defaults are in use.".into()),
            ),
        };
        Self { path, saved, error }
    }
    fn snapshot(&self) -> Snapshot {
        Snapshot {
            preferences: self.saved.preferences.clone(),
            storage_error: self.error.clone(),
        }
    }
    fn update(&mut self, preferences: Preferences) -> Result<Snapshot, String> {
        if preferences.version != 1 {
            return Err("Unsupported preferences version".into());
        }
        let previous = self.saved.preferences.clone();
        let previous_geometry = self.saved.geometry.clone();
        self.saved.preferences = preferences;
        if !self.saved.preferences.remember_window {
            self.saved.geometry = None;
        }
        if let Err(error) = self.persist() {
            self.saved.preferences = previous;
            self.saved.geometry = previous_geometry;
            return Err(error);
        }
        Ok(self.snapshot())
    }
    fn persist(&mut self) -> Result<(), String> {
        use std::io::Write;
        let result = (|| {
            let parent = self.path.parent().ok_or(())?;
            std::fs::create_dir_all(parent).map_err(|_| ())?;
            let mut nonce = [0; 16];
            getrandom::fill(&mut nonce).map_err(|_| ())?;
            let temp = parent.join(format!(".preferences-{}.tmp", hex::encode(nonce)));
            let write = (|| {
                let mut file = std::fs::OpenOptions::new()
                    .create_new(true)
                    .write(true)
                    .open(&temp)
                    .map_err(|_| ())?;
                file.write_all(&serde_json::to_vec_pretty(&self.saved).map_err(|_| ())?)
                    .map_err(|_| ())?;
                file.sync_all().map_err(|_| ())?;
                drop(file);
                #[cfg(windows)]
                crate::mining::readiness::replace_file(&temp, &self.path).map_err(|_| ())?;
                #[cfg(not(windows))]
                std::fs::rename(&temp, &self.path).map_err(|_| ())?;
                Ok(())
            })();
            if write.is_err() {
                let _ = std::fs::remove_file(temp);
            }
            write
        })();
        self.error = result.err().map(|_: ()| "Application preferences could not be saved. Your previous saved preferences remain unchanged.".into());
        self.error.clone().map_or(Ok(()), Err)
    }
}
#[tauri::command]
pub fn application_preferences(store: tauri::State<'_, Mutex<Store>>) -> Result<Snapshot, String> {
    Ok(store
        .lock()
        .map_err(|_| "Preferences unavailable")?
        .snapshot())
}
#[tauri::command]
pub fn update_application_preferences(
    app: tauri::AppHandle,
    preferences: Preferences,
    store: tauri::State<'_, Mutex<Store>>,
) -> Result<Snapshot, String> {
    let mut store = store.lock().map_err(|_| "Preferences unavailable")?;
    let snapshot = store.update(preferences)?;
    drop(store);
    // Seed normal geometry immediately, including when the next action is minimise.
    if let Some(window) = app.get_webview_window("main") {
        observe_geometry(&window.as_ref().window());
    }
    Ok(snapshot)
}
pub fn behaviour(app: &tauri::AppHandle) -> Preferences {
    app.try_state::<Mutex<Store>>()
        .and_then(|store| store.lock().ok().map(|s| s.saved.preferences.clone()))
        .unwrap_or_default()
}
pub fn capture(window: &tauri::Window) {
    observe_geometry(window);
    let Some(store) = window.try_state::<Mutex<Store>>() else {
        return;
    };
    let Ok(mut store) = store.lock() else {
        return;
    };
    if store.saved.preferences.remember_window {
        let _ = store.persist();
    }
}
pub fn observe_geometry(window: &tauri::Window) {
    if !behaviour(window.app_handle()).remember_window || window.is_minimized().unwrap_or(true) {
        return;
    }
    // Native window queries can dispatch to the UI thread. Keep them outside the lock.
    let (Ok(position), Ok(size), Ok(maximized)) = (
        window.outer_position(),
        window.inner_size(),
        window.is_maximized(),
    ) else {
        return;
    };
    let maximized_fallback = if maximized {
        window.current_monitor().ok().flatten().map(|monitor| {
            let area = monitor.work_area();
            let width =
                ((1180.0 * monitor.scale_factor()) as u32).min(area.size.width.saturating_sub(32));
            let height =
                ((780.0 * monitor.scale_factor()) as u32).min(area.size.height.saturating_sub(32));
            Geometry {
                x: area
                    .position
                    .x
                    .saturating_add(((area.size.width - width) / 2) as i32),
                y: area
                    .position
                    .y
                    .saturating_add(((area.size.height - height) / 2) as i32),
                width,
                height,
                maximized: true,
            }
        })
    } else {
        None
    };
    let Some(store) = window.try_state::<Mutex<Store>>() else {
        return;
    };
    let Ok(mut store) = store.lock() else {
        return;
    };
    if !store.saved.preferences.remember_window {
        return;
    }
    if !maximized {
        store.saved.geometry = Some(Geometry {
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
            maximized,
        });
    } else if let Some(geometry) = &mut store.saved.geometry {
        geometry.maximized = true;
    } else {
        // First enabled while maximized: retain the state with a safe restore rectangle.
        store.saved.geometry = maximized_fallback;
    }
}
pub fn restore(window: &tauri::WebviewWindow) {
    let store = window.state::<Mutex<Store>>();
    let Ok(store) = store.lock() else {
        return;
    };
    if !store.saved.preferences.remember_window {
        return;
    }
    let Some(g) = store.saved.geometry.as_ref().filter(|g| g.valid()).cloned() else {
        return;
    };
    // Window mutations can synchronously emit events; never hold the store lock.
    drop(store);
    // Reject off-screen or oversized geometry after a monitor/DPI change.
    if window
        .available_monitors()
        .unwrap_or_default()
        .iter()
        .any(|m| {
            let area = m.work_area();
            g.visible(
                area.position.x,
                area.position.y,
                area.size.width,
                area.size.height,
            )
        })
    {
        let _ = window.set_size(tauri::PhysicalSize::new(g.width, g.height));
        let _ = window.set_position(tauri::PhysicalPosition::new(g.x, g.y));
        if g.maximized {
            let _ = window.maximize();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn defaults_preserve_lifecycle_and_malformed_recovery() {
        let root = std::env::temp_dir().join(format!("ember-preferences-{}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();
        let path = root.join("preferences.json");
        std::fs::write(&path, b"broken").unwrap();
        let mut store = Store::load(path.clone());
        assert_eq!(store.saved.preferences, Preferences::default());
        assert!(store.error.is_some());
        assert!(!store.saved.preferences.minimise_to_tray);
        assert_eq!(
            store.saved.preferences.close_behaviour,
            CloseBehaviour::Tray
        );
        store.saved.preferences.remember_window = true;
        store.persist().unwrap();
        assert!(Store::load(path.clone()).saved.preferences.remember_window);
        std::fs::write(&path, br#"{"preferences":{"version":99}}"#).unwrap();
        assert_eq!(
            Store::load(path.clone()).saved.preferences,
            Preferences::default()
        );
        std::fs::remove_file(path).unwrap();
        std::fs::remove_dir(root).unwrap();
    }
    #[test]
    fn geometry_requires_visible_bounded_window() {
        let g = Geometry {
            x: -1200,
            y: 40,
            width: 1000,
            height: 700,
            maximized: false,
        };
        assert!(g.valid());
        assert!(g.visible(-1920, 0, 1920, 1080));
        assert!(!g.visible(0, 0, 1920, 1080));
        assert!(!Geometry { width: 1, ..g }.valid());
    }
    #[test]
    fn failed_save_rolls_back_behaviour_and_reset_is_scoped() {
        let root =
            std::env::temp_dir().join(format!("ember-preferences-reset-{}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();
        let sentinel = root.join("setup-v1.json");
        std::fs::write(&sentinel, b"wallet and consent sentinel").unwrap();
        let path = root.join("preferences.json");
        let mut store = Store::load(path.clone());
        let selected = Preferences {
            remember_window: true,
            minimise_to_tray: true,
            close_behaviour: CloseBehaviour::Quit,
            ..Preferences::default()
        };
        store.update(selected.clone()).unwrap();
        assert_eq!(Store::load(path.clone()).saved.preferences, selected);
        // A file used as a parent deterministically simulates failed persistence.
        store.path = sentinel.join("cannot-save.json");
        assert!(store.update(Preferences::default()).is_err());
        assert_eq!(store.saved.preferences, selected);
        assert_eq!(Store::load(path.clone()).saved.preferences, selected);
        store.path = path.clone();
        store.saved.geometry = Some(Geometry {
            x: 0,
            y: 0,
            width: 1000,
            height: 700,
            maximized: false,
        });
        store.update(Preferences::default()).unwrap();
        let reset = Store::load(path.clone());
        assert_eq!(reset.saved.preferences, Preferences::default());
        assert!(reset.saved.geometry.is_none());
        assert_eq!(
            std::fs::read(&sentinel).unwrap(),
            b"wallet and consent sentinel"
        );
        assert!(serde_json::from_str::<Preferences>(r#"{"rememberWindow":"yes"}"#).is_err());
        assert!(serde_json::from_str::<Preferences>(r#"{"closeBehaviour":"background"}"#).is_err());
        assert!(store
            .update(Preferences {
                version: 2,
                ..Preferences::default()
            })
            .is_err());
        std::fs::remove_file(path).unwrap();
        std::fs::remove_file(sentinel).unwrap();
        std::fs::remove_dir(root).unwrap();
    }
}
