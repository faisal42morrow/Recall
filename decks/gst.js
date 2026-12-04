/*
  GST deck. Append new rows at the bottom of the array each day.

  s    = Section / Rule / Para / Notification etc. label (first column)
  kind = "Section" | "Rule" | "Other"   (Other = para, notification, form...)  -> red ink in your Section column
  act  = "CGST" | "IGST"
  sa   = SumArt page, as chapter.page  e.g. "7.12"
  cb   = Chartbook page number (1-102)
  t    = Topic. Use \n for a line break. Wrap RED-INK text in [[double brackets]].
*/
window.DECKS = window.DECKS || [];
window.DECKS.push({
  id: "gst",
  name: "GST",
  cards: [
    // ---------- Page 1 ----------
    { s: "Sec 15(1)", kind: "Section", act: "CGST", sa: "7.1", cb: 25, t: "VOS = Txn Value (Unrelated + Sole Consideration)" },
    { s: "Sec 15(2)", kind: "Section", act: "CGST", sa: "7.1", cb: 25, t: "Inclusion\n[[TOPIS]]" },
    { s: "Sec 15(3)", kind: "Section", act: "CGST", sa: "7.2", cb: 25, t: "Discount\n[[ALI]]" },
    { s: "Sec 15(4)", kind: "Section", act: "CGST", sa: "7.6", cb: 25, t: "If VOS cannot be determined thru (1)" },
    { s: "Rule 27", kind: "Rule", act: "CGST", sa: "7.6", cb: 25, t: "Money is not sole/whole consideration" },
    { s: "Rule 28", kind: "Rule", act: "CGST", sa: "7.7", cb: 25, t: "VOS b/w RP/DP (except Agent)" },
    { s: "Rule 29", kind: "Rule", act: "CGST", sa: "7.11", cb: 25, t: "VOSOG made or rec'd thru an agent" },
    { s: "Rule 30", kind: "Rule", act: "CGST", sa: "7.11", cb: 25, t: "VOSOGS on cost basis (110%)" },
    { s: "Rule 31", kind: "Rule", act: "CGST", sa: "7.11", cb: 25, t: "Residual method for determining VOS (reasonable means)" },
    { s: "Sec 15(5)", kind: "Section", act: "CGST", sa: "7.12", cb: 26, t: "VOS for notified Supplies" },
    { s: "Rule 31A", kind: "Rule", act: "CGST", sa: "7.12", cb: 26, t: "VOS of Lottery (100/140) or Actionable Claim (100%)" },
    { s: "Rule 31B", kind: "Rule", act: "CGST", sa: "7.12", cb: 26, t: "VOS of online gaming incl. OMG (Total amt paid/payable)" },
    { s: "Rule 31C", kind: "Rule", act: "CGST", sa: "7.12", cb: 26, t: "VOS of actionable claim in case of casino" },
    { s: "Rule 31D", kind: "Rule", act: "CGST", sa: "7.13", cb: 26, t: "VOSOG on basis of RSP (Tobacco/Cigs)\n= RSP / (100 + rate)%" },
    { s: "Rule 32", kind: "Rule", act: "CGST", sa: "7.14", cb: 26, t: "Optional valuation method" },
    { s: "Rule 32(2)-(5)", kind: "Rule", act: "CGST", sa: "7.14", cb: 26, t: "[[(2)]] Money changer\n[[(3)]] Air travel agent (5%/10%)\n[[(4)]] Life insurance\n[[(5)]] Second-hand goods" },
    { s: "Rule 33", kind: "Rule", act: "CGST", sa: "7.16", cb: 26, t: "Exp. incurred by Pure agent (Excl. from VOS)" },
    { s: "Rule 34", kind: "Rule", act: "CGST", sa: "7.18", cb: 26, t: "Rate of Exch (Goods = CBIC; Services = GAAP)" },
    { s: "Rule 35", kind: "Rule", act: "CGST", sa: "7.18", cb: 26, t: "Value inclusive of taxes (How to make exclusive)" },
    { s: "Sec 31(1)", kind: "Section", act: "CGST", sa: "8.1", cb: 29, t: "TI in case of goods (Before/at the time of removal / making available)" },
    { s: "Sec 31(2)", kind: "Section", act: "CGST", sa: "8.2", cb: 29, t: "TI in case of Services (30 days)\n-> [[Rule 47]]: time limit for TI" },
    { s: "Sec 31(3)", kind: "Section", act: "CGST", sa: "8.3", cb: 29, t: "[[(a)]] RTI\n[[(b)]] No TI\n[[(c)]] BoS\n[[(d)]] Advance (RV)\n[[(e)]] Refund (RV)\n[[(f)]] Self Invoice\n[[(g)]] Payment Voucher\n[[RN BAR SP]]" },
    { s: "Sec 31(4)", kind: "Section", act: "CGST", sa: "8.8", cb: 29, t: "Continuous SOG (Before/at the time of statement/Payment)" },
    { s: "Sec 31(5)", kind: "Section", act: "CGST", sa: "8.7", cb: 29, t: "Continuous SOS (DD/Payment/Completion of Event)" },
    { s: "Sec 31(6)", kind: "Section", act: "CGST", sa: "8.7", cb: 29, t: "SOS ceases b4 completion" },
    { s: "Sec 31(7)", kind: "Section", act: "CGST", sa: "8.9", cb: 29, t: "Sale on approval (at approval, max 6m)" },
    { s: "Rule 46", kind: "Rule", act: "CGST", sa: "8.1", cb: 29, t: "Particulars to be stated in TI" },
    { s: "Rule 46A", kind: "Rule", act: "CGST", sa: "8.5", cb: 29, t: "Invoice-cum-BoS (TS or ES to URP)\nTS = Taxable Supply, ES = Exempt Supply, URP = Unregistered Person" }
    // ---------- Page 2 goes here ----------
  ]
});
