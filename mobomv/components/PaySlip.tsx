"use client";
import { useState } from "react";
import { payCode, type Fee } from "@/lib/memberFee";
import { slipSent, type Member } from "@/lib/members";
import { mvr } from "@/lib/parts";
import { phone } from "@/lib/phone";
import AppIcon from "./AppIcon";

/** How to pay for membership, and where to send the slip. Nothing opens until you confirm the payment in Admin. */
export default function PaySlip({ me, fee }: { me: Member; fee: Fee }) {
  const [sent, setSent] = useState(!!me.sentSlip), to = phone(fee.whatsapp), code = payCode(me.id);
  const [copied, setCopied] = useState(false);
  const text = `Hi MoboMV! Here is my slip for the ${mvr(me.fee)} membership.\nPayment code: ${code}\nUsername: ${me.name}`;
  const mark = () => { if (!sent) { setSent(true); slipSent().catch(() => {}); } };
  return (
    <div className="pay">
      <h2>{sent ? "We're checking your payment" : `Pay ${mvr(me.fee)} to join`}</h2>
      {sent && <p><b>This page opens by itself when your payment is confirmed.</b> You can also come back later. Didn&apos;t send the slip yet? Send it here:</p>}
      <ol className="pay-steps">
        <li><b>Send {mvr(me.fee)}</b><p className="pay-how">{fee.how}</p></li>
        <li><b>Write this code as the remark</b>
          <p className="pay-code"><span className="mono">{code}</span><button type="button" className="btn" onClick={() => { navigator.clipboard?.writeText(code).then(() => setCopied(true)).catch(() => {}); }}>{copied ? "Copied" : "Copy"}</button></p>
          <p>It&apos;s only for you. We use it to find your payment, so without it we can&apos;t confirm you.</p></li>
        <li><b>Send us the slip</b>
      <div className="pay-apps">
        <a className="btn big" onClick={mark} href={`https://wa.me/${to}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><AppIcon app="whatsapp" />Send your slip on WhatsApp</a>
        <a className="btn big" onClick={mark} href={`viber://chat?number=%2B${to}`}><AppIcon app="viber" />Send your slip on Viber</a>
      </div>
        </li>
      </ol>
      <p>Our number is <b>{fee.whatsapp}</b>. On Viber, write your code in the message too.</p>
      <p><b>You can submit your build as soon as we see the money in our account.</b> A slip alone is not enough.</p>
    </div>
  );
}
