import { useFeedbackStyle, useSharedFeedback } from "../hooks/useResultFeedback";

/** A scoped acknowledgement, never an earnings estimate or an artwork state. */
export function WorkFeedback() {
  const pulse = useSharedFeedback();
  const style = useFeedbackStyle(pulse);
  return <div className="work-feedback-slot" aria-label="Newly observed work">
    {pulse && <span key={pulse.id} className="work-feedback" data-tone={pulse.rejected ? "notice" : "accepted"} style={style}>
      <span className="work-feedback-contact" aria-hidden="true" />
      {pulse.accepted > 0 && <span>+{pulse.accepted.toLocaleString()} accepted</span>}
      {pulse.rejected > 0 && <span>+{pulse.rejected.toLocaleString()} rejected</span>}
      <small>{pulse.destination === "userWallet" ? "Your wallet" : "Developer contribution"}</small>
    </span>}
  </div>;
}

/** Caption-only integration: Living Workshop V3 has no accepted-result actor contract. */
export function WorkshopCaption({ activeWork, lifecycle }: { activeWork: boolean; lifecycle: string }) {
  const pulse = useSharedFeedback();
  return <span className="core-caption">SQUISH’S WORKSHOP <span aria-hidden="true"> / </span><span>{pulse?.accepted
    ? `+${pulse.accepted.toLocaleString()} ACCEPTED · ${pulse.destination === "userWallet" ? "YOUR WALLET" : "DEVELOPER CONTRIBUTION"}`
    : activeWork ? "TENDING THE CORE" : lifecycle === "starting" ? "GETTING READY" : lifecycle === "stopping" ? "HEADING HOME" : "AT REST"}</span></span>;
}
