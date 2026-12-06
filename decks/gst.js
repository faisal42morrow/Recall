/*
  GST deck. Append new rows at the bottom of the cards array each day.

  s    = label in the Section column (Sec 15(1), Rule 27, ...)
  kind = "Section" | "Rule" | "Other"  (Other = para / notification / form ...). Non-Section shows in red ink.
  act  = "CGST" | "IGST"
  sa   = SumArt page as chapter.page, e.g. "7.12"      cb = Chartbook page (1-102)
  t    = Topic. \n = line break.
         Red ink in Topic -> wrap in [[double brackets]].
         Special items that become their own questions get a type prefix:
           [[m:TOPIS]] mnemonic   [[r:Rule 47]] rule no.   [[f:GSTR-1]] form
           [[p:Para 5]] para no.  [[n:Notif 12/2017]] notification   [[c:...]] circular   [[o:...]] other
         Plain [[text]] (no prefix) is red styling only.
         Mnemonic letters: in an expansion, wrap the letter the mnemonic uses in {braces}, e.g.
           TIEE = {T}S, {I}nterstate supplies of persons having same PAN, {E}S, {E}xports   (shown as a yellow marker)
*/
window.DECKS = window.DECKS || [];
window.DECKS.push({
  id: "gst",
  name: "GST",
  short: "GST",
  chLabel: "Ch",
  cols: [{ k: "sa", label: "SumArt" }, { k: "cb", label: "Chartbook" }],
  chapterOf: (c) => String(c.sa).split(".")[0],
  cards: [
    // ---------- Page 1 ----------
    { s: "Sec 15(1)", kind: "Section", act: "CGST", sa: "7.1", cb: 25, t: "VOS = Txn Value (Unrelated + Sole Consideration)" },
    { s: "Sec 15(2)", kind: "Section", act: "CGST", sa: "7.1", cb: 25, t: "Inclusion\n[[m:TOPIS]]\nTOPIS = {T}axes (if charged separately), {O}bligation of S met by R, {P}acking & other incidental expenses, {I}PL, {S}ubsidies (linked with price)" },
    { s: "Sec 15(3)", kind: "Section", act: "CGST", sa: "7.2", cb: 25, t: "Discount\n[[m:ALI]]\nALI = {A}greement, {L}inked to invoice, {I}TC reversed" },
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
    { s: "Sec 31(2)", kind: "Section", act: "CGST", sa: "8.2", cb: 29, t: "TI in case of Services (30 days)\n-> [[r:Rule 47]]: time limit for TI" },
    { s: "Sec 31(3)", kind: "Section", act: "CGST", sa: "8.3", cb: 29, t: "[[(a)]] {R}TI\n[[(b)]] {N}o TI\n[[(c)]] {B}oS\n[[(d)]] {A}dvance (RV)\n[[(e)]] {R}efund (RV)\n[[(f)]] {S}elf Invoice\n[[(g)]] {P}ayment Voucher\n[[m:RN BAR SP]]" },
    { s: "Sec 31(4)", kind: "Section", act: "CGST", sa: "8.8", cb: 29, t: "Continuous SOG (Before/at the time of statement/Payment)" },
    { s: "Sec 31(5)", kind: "Section", act: "CGST", sa: "8.7", cb: 29, t: "Continuous SOS (DD/Payment/Completion of Event)" },
    { s: "Sec 31(6)", kind: "Section", act: "CGST", sa: "8.7", cb: 29, t: "SOS ceases b4 completion" },
    { s: "Sec 31(7)", kind: "Section", act: "CGST", sa: "8.9", cb: 29, t: "Sale on approval (at approval, max 6m)" },
    { s: "Rule 46", kind: "Rule", act: "CGST", sa: "8.1", cb: 29, t: "Particulars to be stated in TI" },
    { s: "Rule 46A", kind: "Rule", act: "CGST", sa: "8.5", cb: 29, t: "Invoice-cum-BoS (TS or ES to URP)\nTS = Taxable Supply, ES = Exempt Supply, URP = Unregistered Person" },
    // ---------- Page 2 ----------
    { s: "Sec 32", kind: "Section", act: "CGST", sa: "8.9", cb: 29, t: "Prohibition on unauthorized collection of Tax" },
    { s: "Sec 33", kind: "Section", act: "CGST", sa: "8.9", cb: 29, t: "Amount of tax to be clearly indicated." },
    { s: "Sec 34(1)-(4)", kind: "Section", act: "CGST", sa: "8.9", cb: 29, t: "[[(1)]] Credit Note\n[[(2)]] TL for CN\n[[(3)]] Debit Note\n[[(4)]] TL for DN" },
    { s: "Rule 54", kind: "Rule", act: "CGST", sa: "8.14", cb: 30, t: "TI in Special Circumstances\n[[m:BGPM]]\nBGPM = {B}ank (NBFI), {G}TA, supplier of {P}assengers transport services, {M}ultiplex" },
    { s: "Sec 35(1)", kind: "Section", act: "CGST", sa: "9.1", cb: 31, t: "Every RP shall keep & maintain [[m:PISIOS]] at PPOB\nPISIOS = {P}roduction & mfg of goods, {I}nward & outward supply of G/S/B, {S}tock of goods, {I}TC availed, {O}utput tax payable & paid, {S}uch other particulars (as per rule 56)" },
    { s: "Rule 56", kind: "Rule", act: "CGST", sa: "9.3", cb: 31, t: "Maintenance of accounts by Registered Persons" },
    { s: "Rule 57", kind: "Rule", act: "CGST", sa: "9.2", cb: 31, t: "Generation & Maintenance of Electronic Records" },
    { s: "Sec 35(2)", kind: "Section", act: "CGST", sa: "9.2", cb: 31, t: "Maintain irrespective of Reg (Godown/Transporter)" },
    { s: "Rule 58", kind: "Rule", act: "CGST", sa: "9.2", cb: 31, t: "Manner to maintain for records u/s 35(2)" },
    { s: "Sec 35(3)", kind: "Section", act: "CGST", sa: "9.3", cb: 31, t: "Notified (by Commissioner) class to maintain addl accounts" },
    { s: "Sec 35(4)", kind: "Section", act: "CGST", sa: "9.3", cb: 31, t: "Notified (by Commissioner) class relaxed from maintaining accounts" },
    { s: "Sec 35(6)", kind: "Section", act: "CGST", sa: "9.3", cb: 31, t: "Unaccounted goods (deemed supply + 73/74/74A)" },
    { s: "Sec 36", kind: "Section", act: "CGST", sa: "9.4", cb: 31, t: "Period of retention (72m from DD / 1y from disposal)" },
    { s: "Sec 68(1)", kind: "Section", act: "CGST", sa: "10.1", cb: 32, t: "Consignment Value >50k -> PIC must carry docs & devices." },
    { s: "Rule 138", kind: "Rule", act: "CGST", sa: "10.2", cb: "NA", t: "Info to be furnished prior to commencement in [[f:EWB-01]]" },
    { s: "Rule 138A", kind: "Rule", act: "CGST", sa: "10.1", cb: 32, t: "Docs & Devices to be carried by PIC." },
    { s: "Rule 138B", kind: "Rule", act: "CGST", sa: "10.2", cb: 32, t: "Verification of docs & Conveyance." },
    { s: "Rule 138C", kind: "Rule", act: "CGST", sa: "10.2", cb: 32, t: "Inspection & Verification of Goods (Summary Report <24hrs, Final Report <72hrs) [[f:EWB-03]]" },
    { s: "Rule 138D", kind: "Rule", act: "CGST", sa: "10.2", cb: 32, t: "Detained >30m -> upload info (Grievance Report) in [[f:EWB-04]]" },
    { s: "Rule 138E", kind: "Rule", act: "CGST", sa: "10.7", cb: 33, t: "Restriction on furnishing info in Part A of [[f:EWB-01]]\nAppln to Commissioner in [[f:EWB-05]] -> [[allow or reject]] -> issue order in [[f:EWB-06]]" },
    { s: "Sec 12(1)/13(1)", kind: "Section", act: "CGST", sa: "11.1/11.3", cb: 34, t: "Liability to pay tax for [SOG/SOS] shall arise at TOS" },
    { s: "Sec 12(2)/13(2)", kind: "Section", act: "CGST", sa: "11.1/11.3", cb: 34, t: "[TOSOG/TOSOS] under FCM [[n:66/2017 CT]]\n[[No tax on advance for SOG other than AC]]" },
    { s: "Sec 12(3)/13(3)", kind: "Section", act: "CGST", sa: "11.2/11.4", cb: 34, t: "[TOSOG/TOSOS] under [[RCM]]" },
    { s: "Sec 12(5)/13(5)", kind: "Section", act: "CGST", sa: "11.2", cb: 34, t: "Residual [TOSOG/TOSOS]" },
    { s: "Sec 12(6)/13(6)", kind: "Section", act: "CGST", sa: "11.2", cb: 34, t: "IPL." },
    // ---------- Page 3 ----------
    { s: "Sec 14", kind: "Section", act: "CGST", sa: "11.5", cb: 34, t: "Determination of TOS on change in RoT w.r.t\n[[(a) Supply made before Δ]]\n[[(b) Supply made after Δ]]" },
    { s: "Sec 2(52)", kind: "Section", act: "CGST", sa: "1.1", cb: 1, t: "Definition of Goods" },
    { s: "Sec 2(102)", kind: "Section", act: "CGST", sa: "1.1", cb: 1, t: "Definition of Services" },
    { s: "Sec 7(1)(a)", kind: "Section", act: "CGST", sa: "1.3", cb: 2, t: "Activity + Consideration + Business = Supply." },
    { s: "Sec 7(1)(aa)", kind: "Section", act: "CGST", sa: "1.4", cb: 2, t: "Activity/Txn b/w Persons (AOP) & its Persons for Consideration" },
    { s: "Sec 7(1)(b)", kind: "Section", act: "CGST", sa: "1.4", cb: 2, t: "IoS + Consideration + w/wo business" },
    { s: "Sec 7(1)(c)", kind: "Section", act: "CGST", sa: "1.5", cb: 2, t: "Supply w/o Consideration -> [[o:Sch. I]] -> [[m:ARAI]]\nA = business {A}ssets, R = {R}elated Persons, A = {A}gent, I = {I}mportation of Services\nR -> [[m:SCOPE + SC PGBS + SAD]]\nSCOPE = {S}tocks/Shares >=25% in both, {C}ontrol (direct/indirect), {O}fficer/Directors of one another's businesses, {P}artners in business, {E}mployer & employee\nSC PGBS = {S}pouse & {C}hildren; {P}arents, {G}randparents, {B}rothers, {S}isters\nSAD = {S}ole {A}gent/{D}istributors" },
    { s: "Sec 7(1A)", kind: "Section", act: "CGST", sa: "1.8", cb: 2, t: "SOG or SOS -> [[o:Sch. II]] -> [[T/F, Lease, Job Work, BA]] -> [[SOS/SOS]]" },
    { s: "Sec 7(2)(a)", kind: "Section", act: "CGST", sa: "1.15", cb: 2, t: "NSOG/NSOS -> [[o:Sch. III]]\n[[1. EE-ER]]\n[[2. Courts]]\n[[3. MP/MLA]]\n[[4. Funeral]]\n[[5. L&B]]\n[[6. AC]] -> [[m:BCG HLO]]\nBCG HLO = {B}etting, {C}asino, {G}ambling, {H}orse Racing, {L}ottery, {O}nline money gaming\n[[7. Merchant Trading]]\n[[8. High Sea Sales]]\n[[9. Co-Insurance]]\n[[10. Re-Insurance]]" },
    { s: "Sec 7(2)(b)", kind: "Section", act: "CGST", sa: "1.19", cb: 2, t: "Notified Activities 243G/243W + licence for ALHC." },
    { s: "Sec 2(30)", kind: "Section", act: "CGST", sa: "1.20", cb: 2, t: "Definition of Composite Supply" },
    { s: "Sec 2(74)", kind: "Section", act: "CGST", sa: "1.20", cb: 2, t: "Definition of Mixed Supply" },
    { s: "Sec 8", kind: "Section", act: "CGST", sa: "1.20", cb: 2, t: "Taxability of [[(a)]] CS (Principal) [[(b)]] MS (Highest)" },
    { s: "Sec 7", kind: "Section", act: "IGST", sa: "2.2", cb: 5, t: "Interstate Supply." },
    { s: "Sec 8", kind: "Section", act: "IGST", sa: "2.3", cb: 5, t: "Intrastate Supply" },
    { s: "Sec 9", kind: "Section", act: "IGST", sa: "2.2", cb: 5, t: "Supply in TWI" },
    { s: "Sec 2(5)", kind: "Section", act: "IGST", sa: "2.4", cb: 5, t: "Definition of Export of Goods" },
    { s: "Sec 2(6)", kind: "Section", act: "IGST", sa: "2.4", cb: 5, t: "Definition of Export of Services" },
    { s: "Sec 2(56)", kind: "Section", act: "CGST", sa: "2.1", cb: 5, t: "Definition of India." },
    { s: "Sec 16", kind: "Section", act: "IGST", sa: "2.4", cb: 5, t: "Zero Rated Supplies." },
    { s: "Sec 9(1)/5(1)", kind: "Section", act: "CGST", sa: "3.1", cb: 6, t: "Normal levy (FCM)" },
    { s: "Sec 9(2)", kind: "Section", act: "CGST", sa: "3.2", cb: 6, t: "Levy on [[m:HPMAN]]\nHPMAN = {H}igh speed diesel, {P}etroleum crude, {M}otor spirit, {A}viation turbine fuel, {N}atural gas" },
    { s: "Sec 9(3)", kind: "Section", act: "CGST", sa: "3.3", cb: 6, t: "RCM\nGoods: [[n:4/2017 CT(R)]] -> [[m:CROPS BELT + Metal Scrap]]\nCROPS BELT = {C}ashew nuts, {R}aw cotton, {O}ld & used goods/vehicles, {P}SLC, {S}ilk yarn, {B}idi leaves, {E}ssential oils, supply of {L}ottery, {T}obacco leaves; + Metal Scrap\nServices: [[n:13/2017 CT(R)]] -> [[m:DIAGRAMS]]\nDIAGRAMS = {D}irector, {D}irect selling agents (individuals), {I}nsurance agents, {A}dvocate, {A}rbitral tribunal, {A}uthor, business facilitator & {A}gent of business correspondent, {G}TA, {G}ovt (to BE > ATO; IMP > RP), {R}enting (AP > Resi > RP(business); URP > IMP > RP), {R}ecovery agent, {R}enting of MV (AP > BC(TT)), AP > TDR/FSI or lease > 30yrs > promoter, {M}usic composer/photographer/artist, {M}embers of overseeing committee, {S}ponsorship, {S}ecurity services, {S}ervices of lending of Securities" },
    { s: "Sec 9(4)", kind: "Section", act: "CGST", sa: "3.14", cb: 6, t: "Input Supply of Services / Cement / CG by promoters" },
    // ---------- Page 4 ----------
    { s: "Sec 10(1)", kind: "Section", act: "CGST", sa: "4.1", cb: 7, t: "Persons eligible for Composition Scheme: [[m:MTR]] > [[m:MANTUS]] (75L) & [[m:OAK]] of HP (1.5Cr)" },
    { s: "Sec 10(2)", kind: "Section", act: "CGST", sa: "4.4", cb: 7, t: "Persons Ineligible: [[m:MINES]]\nM -> [[m:A TIP BET]]\nM = {M}anufacturer of A TIP BET\nA TIP BET = {A}erated water, {T}obacco, {I}ce cream, {P}an masala, {B}ricks (fly ash bricks/blocks/aggregate; fossil meals/similar siliceous earth; building bricks), {E}arth/roofing {T}iles\nI = {I}nterstate o/w supplier of G/S/B\nN = Supplier of {N}on-taxable G/S/B\nN = {N}RTP/CTP\nE = Supplying services through {E}CO\nS = {S}ervices providers except R/C or others upto 10% of TO/5L(h)" },
    { s: "Sec 10(2A)", kind: "Section", act: "CGST", sa: "4.4", cb: 7, t: "Option for person ineligible u/ss (1)/(2): [[m:MINE]]" },
    { s: "Sec 10(5)", kind: "Section", act: "CGST", sa: "4.NA", cb: 7, t: "PO believes contravention/not eligible\n[[m:OAK]] of HP (40L/20L)" },
    { s: "Sec 22", kind: "Section", act: "CGST", sa: "5.2", cb: 8, t: "Person liable to register: [[m:M²NT]] (10L), [[m:PUMAS]] of TG (20L), [[m:OAK]] of HP (40L/20L)" },
    { s: "Sec 2(6)", kind: "Section", act: "CGST", sa: "5.1", cb: 8, t: "Aggregate Turnover: [[m:TIEE]]\nTIEE = {T}S, {I}nterstate supplies of persons having same PAN, {E}S, {E}xports" },
    { s: "Sec 23", kind: "Section", act: "CGST", sa: "5.5", cb: 8, t: "Person not liable to register: [[m:TIPBET]]" },
    { s: "Sec 24", kind: "Section", act: "CGST", sa: "5.6", cb: 8, t: "Compulsory Registration: [[m:CREATIONS]]\nCREATIONS = {C}TP, {R}CM, {E}CO, {A}gent, {T}DS/TCS, {I}DS/Interstate, {O}IDAR/OMG, {N}RTP, {S}uch other persons" },
    { s: "Sec 25(1)", kind: "Section", act: "CGST", sa: "5.9", cb: 9, t: "Procedure for Registration" },
    { s: "Rule 8", kind: "Rule", act: "CGST", sa: "5.9", cb: 9, t: "Application: [[f:REG-01]] (Declar + Docs), [[f:REG-02]] (Ack)" },
    { s: "Rule 9", kind: "Rule", act: "CGST", sa: "5.11", cb: 9, t: "Verification: [[f:REG-03]] (Notice), [[f:REG-04]] (CID), [[f:REG-05]] (reject)" },
    { s: "Rule 10", kind: "Rule", act: "CGST", sa: "5.12", cb: 9, t: "Issue of RC: [[f:REG-06]]" },
    { s: "Rule 10A", kind: "Rule", act: "CGST", sa: "5.12", cb: 9, t: "Furnish Bank details within 30 days" },
    { s: "Rule 10B", kind: "Rule", act: "CGST", sa: "5.13", cb: 9, t: "AA for [[m:RRR]]\nRRR = {R}efund u/r 89, {R}efund u/r 96, {R}evocation u/f Reg 21" },
    { s: "Rule 9A", kind: "Rule", act: "CGST", sa: "5.16", cb: 9, t: "Grant of RC electronically within 3 WDs (On identification of portal)" },
    { s: "Rule 18", kind: "Rule", act: "CGST", sa: "5.13", cb: 9, t: "Display RC & GSTIN on name board" },
    { s: "Rule 25", kind: "Rule", act: "CGST", sa: "5.12", cb: 9, t: "PV in certain cases: [[f:REG-30]] (verification report)" },
    { s: "Rule 14A", kind: "Rule", act: "CGST", sa: "5.14", cb: 10, t: "Fastrack Registration" },
    { s: "Sec 25", kind: "Section", act: "CGST", sa: "5.17", cb: 11, t: "[[(2)]] Sep Regn -> [[r:Rule 11]]: Sep Appln\n[[(3)]] Voluntary Regn\n[[(4)]] DP\n[[(5)]] Est. of DP\n[[(6)]] PAN Mandatory\n[[(6A)]] AA on notified date\n[[(6B)]] AA (for [[I]]ndividuals)\n[[(6C)]] AA (Authorized signatory, Managing & authorized partners, Karta) from 1/4/20 -> [[m:I AM Karta]]\nI AM Karta = {I}ndividuals, {A}uthorized signatory, {M}anaging & authorized partners, {Karta}\n[[(6D)]] AA NA to [[m:NDL PSU]]\nNDL PSU = {N}ot a citizen, {D}ept/estt of CG/SG, {L}ocal authority, {P}SU, {S}tatutory body, {U}IN Holders\n[[(7)]] NRTP -> [[f:REG-09]]\n[[(8)]] Suo-Motu Regn -> [[r:Rule 16]]\n[[(9)]] UIN -> [[f:REG-13]] (Appln)" },
    { s: "Sec 26", kind: "Section", act: "CGST", sa: "5.21", cb: 11, t: "Deemed grant/reject across CGST/SGST/UTGST" },
    { s: "Rule 12", kind: "Rule", act: "CGST", sa: "5.18", cb: 11, t: "TDS deductor/TCS Collector -> [[f:REG-07]] (Appln)" },
    { s: "Sec 27", kind: "Section", act: "CGST", sa: "5.21", cb: 12, t: "CTP/NRTP: CTP: [[f:REG-01]], NRTP: [[f:REG-09]] + PP\n[[f:REG-06]] (grant)\n[[r:Rule 15]]: Extn -> [[f:REG-11]]: grant" },
    { s: "Sec 28", kind: "Section", act: "CGST", sa: "5.22", cb: 12, t: "Amendment: [[f:REG-14]] (Appln), [[f:REG-15]] (grant)" },
    { s: "Sec 29", kind: "Section", act: "CGST", sa: "5.24", cb: 13, t: "Cancellation/Suspension of Registration\n(1) Suo-Motu -> [[r:Rule 22]]; Appln by RP/Legal Heir -> [[r:Rule 20]]\n(2) PO Cancels: [[r:Rule 21]]" }
    // ---------- Page 5 goes here ----------
  ]
});
