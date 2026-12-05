/*
  Ind AS deck (CA Final). Chapter = "Group" 1-6, taken from the blank-line groupings in your list.
  s = standard number, t = title. Add new rows at the bottom.
*/
window.DECKS = window.DECKS || [];
const G = (g, s, t) => ({ s: "Ind AS " + s, kind: "Ind AS", ch: [String(g)], t });
window.DECKS.push({
  id: "indas",
  name: "Ind AS",
  short: "Ind AS",
  chLabel: "Group",
  noRed: true,
  cols: [],
  cards: [
    G(1, 16, "Property, Plant and Equipment"),
    G(1, 38, "Intangible Assets"),
    G(1, 40, "Investment Property"),
    G(1, 36, "Impairment of Assets"),
    G(1, 105, "Non-current Assets Held for Sale and Discontinued Operations"),
    G(1, 23, "Borrowing Costs"),
    G(1, 41, "Agriculture"),
    G(1, 2, "Inventories"),
    G(1, 20, "Accounting for Government Grants and Disclosure of Government Assistance"),

    G(2, 113, "Fair Value Measurement"),
    G(2, 102, "Share-based Payment"),
    G(2, 109, "Financial Instruments"),

    G(3, 33, "Earnings per Share"),
    G(3, 37, "Provisions, Contingent Liabilities and Contingent Assets"),
    G(3, 19, "Employee Benefits"),
    G(3, 1, "Presentation of Financial Statements"),
    G(3, 10, "Events after the Reporting Period"),
    G(3, 8, "Accounting Policies, Changes in Accounting Estimates and Errors"),
    G(3, 7, "Statement of Cash Flows"),
    G(3, 34, "Interim Financial Reporting"),

    G(4, 103, "Business Combinations"),
    G(4, 12, "Income Taxes"),
    G(4, 110, "Consolidated Financial Statements"),
    G(4, 111, "Joint Arrangements"),
    G(4, 28, "Investments in Associates and Joint Ventures"),
    G(4, 21, "The Effects of Changes in Foreign Exchange Rates"),

    G(5, 24, "Related Party Disclosures"),
    G(5, 108, "Operating Segments"),
    G(5, 101, "First-time Adoption of Indian Accounting Standards"),

    G(6, 115, "Revenue from Contracts with Customers"),
    G(6, 116, "Leases")
  ]
});
