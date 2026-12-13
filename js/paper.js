// Demo question paper used by the prototype.
// Like a board paper, each question is printed in both languages. "text"/"lang" is how it appears in a mixed paper;
// a student who chose Hindi or English hears and sees textHi or textEn.
window.SWALEKH_PAPER = {
  title: "Class 10 Science — Practice Paper",
  subject: "Science",
  baseMinutes: 60,          // normal exam time
  extraPerHour: 20,         // compensatory time: 20 minutes per hour
  questions: [
    { id: 1, marks: 2, lang: "en-IN", text: "Define photosynthesis.",
      textEn: "Define photosynthesis.", textHi: "प्रकाश संश्लेषण की परिभाषा लिखिए।" },
    { id: 2, marks: 2, lang: "hi-IN", text: "प्रकाश संश्लेषण के लिए दो आवश्यक शर्तें लिखिए।",
      textEn: "Write two conditions necessary for photosynthesis.", textHi: "प्रकाश संश्लेषण के लिए दो आवश्यक शर्तें लिखिए।" },
    { id: 3, marks: 3, lang: "hi-IN", text: "श्वसन और प्रकाश संश्लेषण में अंतर लिखिए।",
      textEn: "Write the differences between respiration and photosynthesis.", textHi: "श्वसन और प्रकाश संश्लेषण में अंतर लिखिए।" },
    { id: 4, marks: 2, lang: "en-IN", text: "Write the balanced chemical equation for photosynthesis.",
      textEn: "Write the balanced chemical equation for photosynthesis.", textHi: "प्रकाश संश्लेषण का संतुलित रासायनिक समीकरण लिखिए।" }
  ]
};

// A paper set by the teacher on paper-setup.html replaces the sample paper on this computer.
(function () {
  try {
    const saved = JSON.parse(localStorage.getItem("swalekh_paper_v1") || "null");
    if (saved && Array.isArray(saved.questions) && saved.questions.length) {
      window.SWALEKH_PAPER = Object.assign({}, window.SWALEKH_PAPER, saved, { custom: true });
    }
  } catch (e) { /* keep the sample paper */ }
})();
