/*
  WEDDING INVITATION - EDIT YOUR DETAILS HERE
  You can change the names, date, venue and wording without editing the design.
*/

window.WEDDING_CONFIG = {
  // Couple's names
  groomName: "اسم العريس",
  brideName: "اسم العروس",

  // Wedding date and time
  // DEMO VALUE: currently set to the date shown in your latest preview; replace it with the real wedding date if needed.
  // Format: YYYY-MM-DDTHH:MM:SS (local Morocco time on the visitor's device)
  weddingDateISO: "2026-12-13T20:30:00",
  dateLabel: "13 Décembre 2026",
  time: "20 H 30",

  // Venue
  venueName: "PALAIS ROYAL DES FÊTES",
  venueCity: "Casablanca — Maroc",
  venueAddress: "Palais Royal des Fêtes, Casablanca, Maroc",
  venueDescription: "Accédez facilement à la localisation via Google Maps.",

  // Welcome page
  welcomeTitle: "Bienvenue à notre grand jour",
  welcomeText: "Dans l'élégance de cette journée exceptionnelle, votre présence serait pour nous le plus précieux des cadeaux et l'expression d'un bonheur partagé.",

  // Adults-only notice
  adultsTitle: "جنة الأطفال منازلهم",
  adultsMessageFrench: "Afin de permettre à chacun de profiter pleinement de la fête, nous avons choisi de célébrer notre mariage entre adultes uniquement.",
  adultsMessageArabic: "حرصاً منا على أن يستمتع الجميع بأجواء هذا الاحتفال المميز، نرجو أن يكون حفل زفافنا مخصصاً للكبار فقط. نشكركم من القلب على حسن تفهمكم.",

  // No photography notice
  noPhotoFrench: "Pour profiter pleinement de cette belle journée, nous vous prions de ne prendre ni photos ni vidéos pendant la célébration. Merci de vivre chaque instant avec nous.",
  noPhotoArabic: "حرصاً على الاستمتاع بكل لحظة من هذا اليوم الجميل، نرجو منكم عدم التقاط الصور أو تسجيل الفيديوهات أثناء الاحتفال. شكراً لتفهمكم ومشاركتنا فرحتنا.",

  // RSVP text
  rsvpArabicTitle: "يرجى تأكيد الحضور وشكراً لكم",
  guestNameLabel: "Nom et prénom",
  attendanceLabel: "Votre réponse :",
  acceptLabel: "Oui, je viendrai avec plaisir.",
  declineLabel: "Avec regret, je ne pourrai pas.",
  messageLabel: "Un petit message (optionnel)",
  submitButton: "ENVOYER MA RÉPONSE",

  // RSVP delivery
  // Keep empty until we connect a free form endpoint (for example Google Apps Script).
  // Without an endpoint, the RSVP form will show a demo notice and will NOT send answers.
  rsvpEndpoint: ""
};
