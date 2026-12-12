// AFM lecture list (from AFM_EO_Schedule_Formatted.xlsx). One entry per video file; each is its own checkbox.
// l = label, min = minutes, raw = file name as shown in the video app, url = YouTube link (first lectures), opt = optional, est = duration not in the sheet (assumed).
window.AFM = {
 deadline: "2027-01-31",
 chapters: [
  { n: 1, name: "Mergers, Acquisition & Restructuring (incl. Intro)", lecs: [
    {"id": "1-1", "l": "1", "min": 202, "raw": null, "url": "https://www.youtube.com/live/ANSsBstVDPA?si=AzyETzVPV0dkXnCa"},
    {"id": "1-2", "l": "2", "min": 184, "raw": null, "url": "https://youtu.be/XVxhVd8mFMo?si=fwrr443w2dywEC-g"},
    {"id": "1-3", "l": "3", "min": 213, "raw": null, "url": "https://www.youtube.com/live/SuF2QQOfFsE?si=t5JLRiJNR3ANuU1S"},
    {"id": "1-4", "l": "4", "min": 205, "raw": null, "url": "https://www.youtube.com/live/yNXda9nX4xQ?si=joOXKwB9tI2TVFhy"},
    {"id": "1-5", "l": "5", "min": 221, "raw": null, "url": "https://www.youtube.com/live/k2e9kjJXB38?si=p3PcaQUyYIk3qZjb"},
    {"id": "1-6", "l": "6", "min": 228, "raw": null, "url": "https://www.youtube.com/live/mvb34fy-3EI?si=d_2DWO0dZvHBVMTO"}
  ] },
  { n: 2, name: "Security Valuation & Business Valuation", lecs: [
    {"id": "2-1A", "l": "1A", "min": 109, "raw": null, "url": "https://youtu.be/vHsB5vueH90?si=rzyxqQxNnOd654_Q"},
    {"id": "2-1B", "l": "1B", "min": 73, "raw": null, "url": "https://youtu.be/8zENsNInnUc?si=_oUpQnTupjt53-wQ"},
    {"id": "2-2A", "l": "2A", "min": 121, "raw": "Lec02A-Valn-(121)"},
    {"id": "2-2B", "l": "2B", "min": 67, "raw": "Lec02B-Valn-(67)"},
    {"id": "2-3A", "l": "3A", "min": 118, "raw": "Lec03A-Valn-(118)"},
    {"id": "2-3B", "l": "3B", "min": 61, "raw": "Lec03B-Valn-(61)"},
    {"id": "2-4", "l": "4", "min": 170, "raw": "Lec04-Valn-(170)"},
    {"id": "2-5A", "l": "5A", "min": 137, "raw": "Lec05A-Valn-(137)"},
    {"id": "2-5B", "l": "5B", "min": 56, "raw": "Lec05B-Valn-(56)"},
    {"id": "2-6A", "l": "6A", "min": 123, "raw": "Lec06A-Valn-(123)"},
    {"id": "2-6B", "l": "6B", "min": 87, "raw": "Lec06B-Valn-(87)"},
    {"id": "2-7A", "l": "7A", "min": 113, "raw": "Lec07A-Valn-(113)"},
    {"id": "2-7B", "l": "7B", "min": 57, "raw": "Lec07B-Valn-(57)"},
    {"id": "2-8A", "l": "8A", "min": 126, "raw": "Lec08A-Valn-(126)"},
    {"id": "2-8B", "l": "8B", "min": 66, "raw": "Lec08B-Valn-(66)"},
    {"id": "2-9A", "l": "9A", "min": 108, "raw": "Lec09A-Valn-(108)"},
    {"id": "2-9B", "l": "9B", "min": 73, "raw": "Lec09B-Valn-(73)"},
    {"id": "2-10", "l": "10", "min": 191, "raw": "Lec10-Valn-(191)"}
  ] },
  { n: 3, name: "Start up Finance", lecs: [
    {"id": "3-1A", "l": "1A", "min": 150, "raw": "Lec01A-StartupFin-(150)"},
    {"id": "3-1B", "l": "1B", "min": 154, "raw": "Lec01B-StartupFin-(154)"}
  ] },
  { n: 4, name: "Portfolio Management", lecs: [
    {"id": "4-1A", "l": "1A", "min": 111, "raw": "Lec01A-Portfolio-(111)"},
    {"id": "4-1B", "l": "1B", "min": 68, "raw": "Lec01B-Portfolio-(68)"},
    {"id": "4-2A", "l": "2A", "min": 125, "raw": "Lec02A-Portfolio-(125)"},
    {"id": "4-2B", "l": "2B", "min": 63, "raw": "Lec02B-Portfolio-(63)"},
    {"id": "4-3A", "l": "3A", "min": 114, "raw": "Lec03A-Portfolio-(114)"},
    {"id": "4-3B", "l": "3B", "min": 82, "raw": "Lec03B-Portfolio-(82)"},
    {"id": "4-4A", "l": "4A", "min": 111, "raw": "Lec04A-Portfolio-(111)"},
    {"id": "4-4B", "l": "4B", "min": 76, "raw": "Lec04B-Portfolio-(76)"},
    {"id": "4-5A", "l": "5A", "min": 139, "raw": "Lec05A-Portfolio-(139)"},
    {"id": "4-5B", "l": "5B", "min": 45, "raw": "Lec05B-Portfolio-(45)"},
    {"id": "4-6A", "l": "6A", "min": 148, "raw": "Lec06A-Portfolio-(148)"},
    {"id": "4-6B", "l": "6B", "min": 47, "raw": "Lec06B-Portfolio-(47)"},
    {"id": "4-7A", "l": "7A", "min": 115, "raw": "Lec07A-Portfolio-(115)"},
    {"id": "4-7B", "l": "7B", "min": 70, "raw": "Lec07B-Portfolio-(70)"},
    {"id": "4-8A", "l": "8A", "min": 97, "raw": "Lec08A-Portfolio-(97)"},
    {"id": "4-8B", "l": "8B", "min": 86, "raw": "Lec08B-Portfolio-(86)"},
    {"id": "4-9", "l": "9", "min": 203, "raw": "Lec09-Portfolio-(203)"},
    {"id": "4-10A", "l": "10A", "min": 146, "raw": "Lec10A-Portfolio-(146)"},
    {"id": "4-10B", "l": "10B", "min": 118, "raw": "Lec10B-Portfolio-(118)"}
  ] },
  { n: 5, name: "Risk Management", lecs: [
    {"id": "5-1A", "l": "1A", "min": 73, "raw": "Lec01A-RiskMngt-(73)"},
    {"id": "5-1B", "l": "1B", "min": 114, "raw": "Lec01B-RiskMngt-(114)"}
  ] },
  { n: 6, name: "Mutual Funds", lecs: [
    {"id": "6-1A", "l": "1A", "min": 110, "raw": "Lec01A-Mutual-(110)"},
    {"id": "6-1B", "l": "1B", "min": 83, "raw": "Lec01B-Mutual-(83)"},
    {"id": "6-2", "l": "2", "min": 161, "raw": "Lec02-Mutual-(161)"},
    {"id": "6-3A", "l": "3A", "min": 127, "raw": "Lec03A-Mutual-(127)"},
    {"id": "6-3B", "l": "3B", "min": 103, "raw": "Lec03B-Mutual-(103)"}
  ] },
  { n: 7, name: "Management of Bonds Portfolio", lecs: [
    {"id": "7-1A", "l": "1A", "min": 128, "raw": "Lec01A-Bonds-(128)"},
    {"id": "7-1B", "l": "1B", "min": 64, "raw": "Lec01B-Bonds-(64)"},
    {"id": "7-2A", "l": "2A", "min": 130, "raw": "Lec02A-Bonds-(130)"},
    {"id": "7-2B", "l": "2B", "min": 53, "raw": "Lec02B-Bonds-(53)"},
    {"id": "7-3A", "l": "3A", "min": 156, "raw": "Lec03A-Bonds-(156)"},
    {"id": "7-3B", "l": "3B", "min": 63, "raw": "Lec03B-Bonds-(63)"},
    {"id": "7-4A", "l": "4A", "min": 107, "raw": "Lec04A-Bonds-(107)"},
    {"id": "7-4B", "l": "4B", "min": 89, "raw": "Lec04B-Bonds-(89)"},
    {"id": "7-5", "l": "5", "min": 167, "raw": "Lec05-Bonds-(167)"},
    {"id": "7-6A", "l": "6A", "min": 103, "raw": "Lec06A-Bonds-(103)"},
    {"id": "7-6B", "l": "6B", "min": 153, "raw": "Lec06B-Bonds-(153)"}
  ] },
  { n: 8, name: "Derivatives Analysis & Valuation", lecs: [
    {"id": "8-1A", "l": "1A", "min": 144, "raw": "Lec01A-Derivatives-(144)"},
    {"id": "8-1B", "l": "1B", "min": 108, "raw": "Lec01B-Derivatives-(108)"},
    {"id": "8-2", "l": "2", "min": 176, "raw": "Lec02-Derivatives-(176)"},
    {"id": "8-3A", "l": "3A", "min": 151, "raw": "Lec03A-Derivatives-(151)"},
    {"id": "8-3B", "l": "3B", "min": 53, "raw": "Lec03B-Derivatives-(53)"},
    {"id": "8-4A", "l": "4A", "min": 111, "raw": "Lec04A-Derivatives-(111)"},
    {"id": "8-4B", "l": "4B", "min": 78, "raw": "Lec04B-Derivatives-(78)"},
    {"id": "8-5A", "l": "5A", "min": 100, "raw": "Lec05A-Derivatives-(100)"},
    {"id": "8-5B", "l": "5B", "min": 82, "raw": "Lec05B-Derivatives-(82)"},
    {"id": "8-5C", "l": "5C", "min": 62, "raw": "Lec05C-Derivatives-(62)"},
    {"id": "8-6A", "l": "6A", "min": 131, "raw": "Lec06A-Derivatives-(131)"},
    {"id": "8-6B", "l": "6B", "min": 101, "raw": "Lec06B-Derivatives-(101)"},
    {"id": "8-7A", "l": "7A", "min": 101, "raw": "Lec07A-Derivatives-(101)"},
    {"id": "8-7B", "l": "7B", "min": 100, "raw": "Lec07B-Derivatives-(100)"},
    {"id": "8-8A", "l": "8A", "min": 110, "raw": "Lec08A-Derivatives-(110)"},
    {"id": "8-8B", "l": "8B", "min": 61, "raw": "Lec08B-Derivatives-(61)"},
    {"id": "8-9A", "l": "9A", "min": 139, "raw": "Lec09A-Derivatives-(139)"},
    {"id": "8-9B", "l": "9B", "min": 43, "raw": "Lec09B-Derivatives-(43)"}
  ] },
  { n: 9, name: "Technical Analysis", lecs: [
    {"id": "9-1A", "l": "1A", "min": 144, "raw": "Lec01A-Technical-(144)"},
    {"id": "9-1B", "l": "1B", "min": 100, "raw": "Lec01B-Technical-(100)"}
  ] },
  { n: 10, name: "Foreign Exchange Exposure & Risk Management", lecs: [
    {"id": "10-1A", "l": "1A", "min": 125, "raw": "Lec01A-Forex-(125)"},
    {"id": "10-1B", "l": "1B", "min": 64, "raw": "Lec01B-Forex-(64)"},
    {"id": "10-2A", "l": "2A", "min": 112, "raw": "Lec02A-Forex-(112)"},
    {"id": "10-2B", "l": "2B", "min": 76, "raw": "Lec02B-Forex-(76)"},
    {"id": "10-3", "l": "3", "min": 173, "raw": "Lec03-Forex-(173)"},
    {"id": "10-4A", "l": "4A", "min": 130, "raw": "Lec04A-Forex-(130)"},
    {"id": "10-4B", "l": "4B", "min": 88, "raw": "Lec04B-Forex-(88)"},
    {"id": "10-5A", "l": "5A", "min": 126, "raw": "Lec05A-Forex-(126)"},
    {"id": "10-5B", "l": "5B", "min": 82, "raw": "Lec05B-Forex-(82)"},
    {"id": "10-6A", "l": "6A", "min": 112, "raw": "Lec06A-Forex-(112)"},
    {"id": "10-6B", "l": "6B", "min": 62, "raw": "Lec06B-Forex-(62)"},
    {"id": "10-7A", "l": "7A", "min": 148, "raw": "Lec07A-Forex-(148)"},
    {"id": "10-7B", "l": "7B", "min": 53, "raw": "Lec07B-Forex-(53)"},
    {"id": "10-8A", "l": "8A", "min": 129, "raw": "Lec08A-Forex-(129)"},
    {"id": "10-8B", "l": "8B", "min": 93, "raw": "Lec08B-Forex-(93)"},
    {"id": "10-9A", "l": "9A", "min": 111, "raw": "Lec09A-Forex-(111)"},
    {"id": "10-9B", "l": "9B", "min": 191, "raw": "Lec09B-Forex-(191)"},
    {"id": "10-10A", "l": "10A", "min": 171, "raw": "Lec10A-Forex-(171)"},
    {"id": "10-10B", "l": "10B", "min": 170, "raw": "Lec10B-Forex-(170)"}
  ] },
  { n: 11, name: "International Financial Management", lecs: [
    {"id": "11-1A", "l": "1A", "min": 140, "raw": "Lec01A-IFM-(140)"},
    {"id": "11-1B", "l": "1B", "min": 172, "raw": "Lec01B-IFM-(172)"}
  ] },
  { n: 12, name: "Advanced Capital Budgeting", lecs: [
    {"id": "12-1A", "l": "1A", "min": 132, "raw": "Lec01A-ACB-(132)"},
    {"id": "12-1B", "l": "1B", "min": 69, "raw": "Lec01B-ACB-(69)"},
    {"id": "12-2A", "l": "2A", "min": 127, "raw": "Lec02A-ACB-(127)"},
    {"id": "12-2B", "l": "2B", "min": 71, "raw": "Lec02B-ACB-(71)"},
    {"id": "12-3A", "l": "3A", "min": 138, "raw": "Lec03A-ACB-(138)"},
    {"id": "12-3B", "l": "3B", "min": 108, "raw": "Lec03B-ACB-(108)"},
    {"id": "12-4", "l": "4", "min": 155, "raw": "Lec04-ACB-(155)"},
    {"id": "12-5", "l": "5", "min": 155, "raw": "Lec05-ACB-(155)"},
    {"id": "12-6A", "l": "6A", "min": 128, "raw": "Lec06A-ACB-(128)"},
    {"id": "12-6B", "l": "6B", "min": 71, "raw": "Lec06B-ACB-(71)"},
    {"id": "12-6C", "l": "6C", "min": 185, "raw": "Lec06C(Optional)-ACB-(185)", "opt": 1},
    {"id": "12-7A", "l": "7A", "min": 136, "raw": "Lec07A-ACB-(136)"},
    {"id": "12-7B", "l": "7B", "min": 113, "raw": "Lec07B-ACB-(113)"}
  ] },
  { n: 13, name: "Interest Rate Risk Management", lecs: [
    {"id": "13-1A", "l": "1A", "min": 151, "raw": "Lec01A-IRRM-(151)"},
    {"id": "13-1B", "l": "1B", "min": 37, "raw": "Lec01B-IRRM-(37)"},
    {"id": "13-2A", "l": "2A", "min": 144, "raw": "Lec02A-IRRM-(144)"},
    {"id": "13-2B", "l": "2B", "min": 71, "raw": "Lec02B-IRRM-(71)"},
    {"id": "13-3A", "l": "3A", "min": 126, "raw": "Lec03A-IRRM-(126)"},
    {"id": "13-3B", "l": "3B", "min": 61, "raw": "Lec03B-IRRM-(61)"},
    {"id": "13-4A", "l": "4A", "min": 88, "raw": "Lec04A-IRRM-(88)"},
    {"id": "13-4B", "l": "4B", "min": 85, "raw": "Lec04B-IRRM-(85)"}
  ] },
  { n: 14, name: "Valuation of Distress", lecs: [
    {"id": "14-1A", "l": "1A", "min": 143, "raw": "Lec01A-Distress-(143)"},
    {"id": "14-1B", "l": "1B", "min": 48, "raw": "Lec01B-Distress-(48)"}
  ] },
  { n: 15, name: "Theory videos", lecs: [
    {"id": "15-T1", "l": "Securitization", "min": 60, "est": 1, "raw": "1 Securitisation"},
    {"id": "15-T2", "l": "Financial Policy & Corporate Strategy", "min": 60, "est": 1, "raw": "2 Fin Policy & Corp Str"},
    {"id": "15-T3", "l": "Credit Derivatives", "min": 60, "est": 1, "raw": "3 Credit Derivatives"},
    {"id": "15-T4", "l": "Misc Theory", "min": 60, "est": 1, "raw": "4 Misc Theory"}
  ] },
 ],
};
