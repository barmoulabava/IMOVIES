import { env } from "./env.js";
import { generateSeatsForScreen, minutesToTime, timeToMinutes } from "../services/seats.js";
const nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
function formatDateOffset(daysOffset) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function createInitialSeedData() {
  const createdAt = nowIso();
  const HERO_TELUGU = "/src/assets/images/hero_telugu_epic_1798023536923.jpg";
  const HERO_SCIFI = "/src/assets/images/hero_scifi_odyssey_1798023537480.jpg";
  const POSTER_TIDE = "/src/assets/images/poster_devara_tide_1798023534756.jpg";
  const POSTER_CIRCUIT = "/src/assets/images/poster_neon_circuit_1798023537985.jpg";
  const POSTER_DYNASTY = "/src/assets/images/poster_royal_dynasty_1798023538956.jpg";
  const POSTER_MIDNIGHT = "/src/assets/images/poster_midnight_thriller_1798023536260.jpg";
  const movies = [
    {
      id: "mov_rudra_te",
      slug: "rudra-samhita",
      title: "Rudra Samhita",
      teluguTitle: "రుద్ర సంహిత",
      tagline: "When the storm breaks, the coast remembers.",
      synopsis: "A former maritime enforcer returns to the volcanic harbor of Machilipatnam to dismantle a ruthless smuggling syndicate that controls the sea lanes under cover of monsoon darkness.",
      originalLanguage: "te",
      languageLabel: "Telugu",
      genres: ["Action", "Drama", "Thriller"],
      durationMinutes: 162,
      certification: "UA 16+",
      releaseDate: formatDateOffset(-14),
      releaseDateConfirmed: true,
      status: "NOW_SHOWING",
      formats: ["2D", "3D", "IMAX 3D"],
      rating: null,
      ratingSource: "Unrated (catalog preview)",
      posterUrl: POSTER_TIDE,
      backdropUrl: HERO_TELUGU,
      trailerYoutubeKey: "ysz5S6PUM-U",
      cast: [
        { name: "Siddharth Rao", role: "Rudra" },
        { name: "Ananya Reddy", role: "Meghana" },
        { name: "Raghava Menon", role: "Keshava" },
        { name: "Vikramaditya Varma", role: "Narayana" }
      ],
      director: "Karthikeya Naidu",
      featured: true,
      trending: true,
      popular: true,
      topRated: true,
      blockbuster: true,
      accentTone: "ember",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_zero_meridian_en",
      slug: "zero-meridian",
      title: "Zero Meridian",
      tagline: "Every shadow leaves a signal.",
      synopsis: "An orbital systems architect uncovers a hidden blackout protocol buried beneath a rain-soaked megacity and has twelve hours to stop a cascading transit collapse.",
      originalLanguage: "en",
      languageLabel: "English",
      genres: ["Sci-Fi", "Thriller", "Action"],
      durationMinutes: 148,
      certification: "UA 13+",
      releaseDate: formatDateOffset(-8),
      releaseDateConfirmed: true,
      status: "NOW_SHOWING",
      formats: ["2D", "3D", "IMAX 3D", "4DX"],
      rating: null,
      ratingSource: "Unrated (catalog preview)",
      posterUrl: POSTER_CIRCUIT,
      backdropUrl: HERO_SCIFI,
      trailerYoutubeKey: "aqz-KE-bpKQ",
      cast: [
        { name: "Daniel Mercer", role: "Elias Ward" },
        { name: "Maya Kapoor", role: "Dr. Sera Nair" },
        { name: "Henrik Lindqvist", role: "Director Vance" }
      ],
      director: "Elena Morales",
      featured: true,
      trending: true,
      popular: true,
      topRated: true,
      blockbuster: false,
      accentTone: "obsidian",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_surya_vamsam_te",
      slug: "eclipse-of-amaran",
      title: "Eclipse of Amaran",
      teluguTitle: "అమరన్ గ్రహణం",
      tagline: "Forged in temple stone, sworn under fire.",
      synopsis: "Set across a fractured fourteenth-century Deccan court, a reluctant royal strategist defends an ancient coastal citadel during the night of a rare total solar eclipse.",
      originalLanguage: "te",
      languageLabel: "Telugu",
      genres: ["Historical", "Action", "Drama"],
      durationMinutes: 174,
      certification: "UA 16+",
      releaseDate: formatDateOffset(-21),
      releaseDateConfirmed: true,
      status: "NOW_SHOWING",
      formats: ["2D", "IMAX 3D"],
      rating: null,
      ratingSource: "Unrated (catalog preview)",
      posterUrl: POSTER_DYNASTY,
      backdropUrl: HERO_TELUGU,
      cast: [
        { name: "Harsha Vardhan", role: "Prince Amaran" },
        { name: "Kavya Sree", role: "Rudramadevi" },
        { name: "Suresh Chandra", role: "General Bhairava" }
      ],
      director: "Srinivasulu Goud",
      featured: true,
      trending: true,
      popular: true,
      topRated: true,
      blockbuster: true,
      accentTone: "gold",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_velvet_alibi_hi",
      slug: "midnight-corridor",
      title: "Midnight Corridor",
      tagline: "One witness. Three lies. Zero exits.",
      synopsis: "When a celebrated archivist disappears from a locked Old Delhi clocktower, an insomniac inspector traces the final hour through a rain-drenched labyrinth of forgotten letters.",
      originalLanguage: "hi",
      languageLabel: "Hindi",
      genres: ["Mystery", "Thriller", "Crime"],
      durationMinutes: 136,
      certification: "A",
      releaseDate: formatDateOffset(-5),
      releaseDateConfirmed: true,
      status: "NOW_SHOWING",
      formats: ["2D"],
      rating: null,
      ratingSource: "Unrated (catalog preview)",
      posterUrl: POSTER_MIDNIGHT,
      backdropUrl: HERO_SCIFI,
      cast: [
        { name: "Arjun Malhotra", role: "Inspector Kabir" },
        { name: "Neha Deshmukh", role: "Riya Sen" },
        { name: "Prakash Kulkarni", role: "Prof. Mehta" }
      ],
      director: "Rohan Banerjee",
      featured: true,
      trending: false,
      popular: true,
      topRated: true,
      blockbuster: false,
      accentTone: "slate",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_agni_rekha_te",
      slug: "agni-rekha",
      title: "Agni Rekha",
      teluguTitle: "అగ్ని రేఖ",
      tagline: "Beyond the red horizon lies the truth.",
      synopsis: "An investigative journalist and a retired railway engineer uncover a decades-old cover-up connecting a decommissioned mountain bridge to an impending election.",
      originalLanguage: "te",
      languageLabel: "Telugu",
      genres: ["Thriller", "Drama"],
      durationMinutes: 142,
      certification: "UA 13+",
      releaseDate: formatDateOffset(12),
      releaseDateConfirmed: true,
      status: "COMING_SOON",
      formats: ["2D", "3D"],
      rating: null,
      ratingSource: "Awaiting release",
      posterUrl: POSTER_MIDNIGHT,
      backdropUrl: HERO_TELUGU,
      cast: [
        { name: "Tarun Teja", role: "Aravind" },
        { name: "Divya Bharathi", role: "Sneha" }
      ],
      director: "Venkatesh Rao",
      featured: false,
      trending: true,
      popular: false,
      topRated: false,
      blockbuster: false,
      accentTone: "ember",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_kalagni_te",
      slug: "kalagni-rising",
      title: "Kalagni Rising",
      teluguTitle: "కాలాగ్ని",
      tagline: "Speed meets destiny.",
      synopsis: "Under the neon flyovers of HITEC City, an underground telemetry driver enters a high-stakes night race to clear his brother’s name before sunrise.",
      originalLanguage: "te",
      languageLabel: "Telugu",
      genres: ["Action", "Sci-Fi"],
      durationMinutes: 151,
      certification: "UA 16+",
      releaseDate: formatDateOffset(28),
      releaseDateConfirmed: false,
      status: "COMING_SOON",
      formats: ["2D", "3D", "4DX"],
      rating: null,
      ratingSource: "Awaiting release",
      posterUrl: POSTER_CIRCUIT,
      backdropUrl: HERO_SCIFI,
      cast: [
        { name: "Nikhil Sai", role: "Varun" },
        { name: "Shruti Menon", role: "Tara" }
      ],
      director: "Prashanth V.",
      featured: false,
      trending: true,
      popular: true,
      topRated: false,
      blockbuster: true,
      accentTone: "crimson",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_chennai_tide_ta",
      slug: "coromandel-drift",
      title: "Coromandel Drift",
      tagline: "The tide takes what the city forgets.",
      synopsis: "Two estranged brothers reunite at a coastal boatyard in Nagapattinam when a century-old shipwreck surfaces with cargo that attracts ruthless syndicate buyers.",
      originalLanguage: "ta",
      languageLabel: "Tamil",
      genres: ["Action", "Drama"],
      durationMinutes: 155,
      certification: "UA 16+",
      releaseDate: formatDateOffset(-10),
      releaseDateConfirmed: true,
      status: "NOW_SHOWING",
      formats: ["2D", "IMAX 3D"],
      rating: null,
      ratingSource: "Unrated (catalog preview)",
      posterUrl: POSTER_TIDE,
      backdropUrl: HERO_TELUGU,
      cast: [
        { name: "Aravind Karthik", role: "Surya" },
        { name: "Priya Sundar", role: "Vennila" }
      ],
      director: "Balaji Krishnan",
      featured: false,
      trending: true,
      popular: true,
      topRated: false,
      blockbuster: true,
      accentTone: "ocean",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_malabar_mist_ml",
      slug: "monsoon-ledger",
      title: "Monsoon Ledger",
      tagline: "Silence is the loudest confession.",
      synopsis: "In a misty Wayanad tea estate cut off by landslides, a young auditor reviews a ledger belonging to a vanished patriarch and discovers every guest shares a motive.",
      originalLanguage: "ml",
      languageLabel: "Malayalam",
      genres: ["Mystery", "Drama"],
      durationMinutes: 132,
      certification: "UA 13+",
      releaseDate: formatDateOffset(-3),
      releaseDateConfirmed: true,
      status: "NOW_SHOWING",
      formats: ["2D"],
      rating: null,
      ratingSource: "Unrated (catalog preview)",
      posterUrl: POSTER_MIDNIGHT,
      backdropUrl: HERO_SCIFI,
      cast: [
        { name: "Akhil Joseph", role: "Mathew" },
        { name: "Meera Nair", role: "Lakshmi" }
      ],
      director: "Thomas Kurian",
      featured: false,
      trending: false,
      popular: false,
      topRated: true,
      blockbuster: false,
      accentTone: "slate",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_deccan_crown_kn",
      slug: "hampi-chronicles",
      title: "Hampi Chronicles",
      tagline: "Empires fall. Echoes remain.",
      synopsis: "An archaeological cartographer deciphers a forgotten astronomical chamber carved into Vijayanagara boulders, igniting a race against private relic hunters.",
      originalLanguage: "kn",
      languageLabel: "Kannada",
      genres: ["Adventure", "Historical", "Mystery"],
      durationMinutes: 158,
      certification: "UA 13+",
      releaseDate: formatDateOffset(19),
      releaseDateConfirmed: true,
      status: "COMING_SOON",
      formats: ["2D", "3D"],
      rating: null,
      ratingSource: "Awaiting release",
      posterUrl: POSTER_DYNASTY,
      backdropUrl: HERO_TELUGU,
      cast: [
        { name: "Rakshith Hegde", role: "Dev" },
        { name: "Sangeetha Rao", role: "Isha" }
      ],
      director: "Chetan Gowda",
      featured: false,
      trending: false,
      popular: true,
      topRated: false,
      blockbuster: false,
      accentTone: "gold",
      createdAt,
      updatedAt: createdAt
    },
    {
      id: "mov_red_signal_te",
      slug: "red-signal-vizag",
      title: "Red Signal",
      teluguTitle: "రెడ్ సిగ్నల్",
      tagline: "Every second past midnight costs a life.",
      synopsis: "A traffic control dispatcher in Visakhapatnam spots a live hijacking sequence across disconnected CCTV feeds and guides an undercover unit across the darkened port city.",
      originalLanguage: "te",
      languageLabel: "Telugu",
      genres: ["Crime", "Thriller", "Action"],
      durationMinutes: 139,
      certification: "UA 16+",
      releaseDate: formatDateOffset(-1),
      releaseDateConfirmed: true,
      status: "NOW_SHOWING",
      formats: ["2D", "3D"],
      rating: null,
      ratingSource: "Unrated (catalog preview)",
      posterUrl: POSTER_CIRCUIT,
      backdropUrl: HERO_SCIFI,
      cast: [
        { name: "Kiran Aditya", role: "Vamsi" },
        { name: "Roshni Varma", role: "ACP Kavitha" }
      ],
      director: "Gautam S.",
      featured: false,
      trending: true,
      popular: true,
      topRated: true,
      blockbuster: true,
      accentTone: "crimson",
      createdAt,
      updatedAt: createdAt
    }
  ];
  const theatres = [
    {
      id: "th_amb_hyd",
      name: "IMOVIES Grand Luxe — Jubilee Hills",
      address: "Road No. 36, Jubilee Hills",
      city: "Hyderabad",
      state: "Telangana",
      pincode: "500033",
      coordinates: { lat: 17.4319, lng: 78.4092 },
      facilities: ["Dolby Atmos", "Laser 4K", "Recliner Lounge", "Valet Parking", "F&B Butler"],
      contactPhone: "+91 40 2355 8100",
      active: true,
      createdAt
    },
    {
      id: "th_prasads_hyd",
      name: "IMOVIES IMAX Pavilion — Necklace Road",
      address: "NTR Marg, Hussain Sagar",
      city: "Hyderabad",
      state: "Telangana",
      pincode: "500063",
      coordinates: { lat: 17.4126, lng: 78.4652 },
      facilities: ["IMAX Laser", "3D Projection", "Accessible Seating", "Food Court"],
      contactPhone: "+91 40 2345 6200",
      active: true,
      createdAt
    },
    {
      id: "th_vizag_inox",
      name: "IMOVIES Coastal Arena — Beach Road",
      address: "RK Beach Promenade, Pandurangapuram",
      city: "Visakhapatnam",
      state: "Andhra Pradesh",
      pincode: "530003",
      coordinates: { lat: 17.7143, lng: 83.3236 },
      facilities: ["Dolby 7.1", "Laser 3D", "Cafe Lounge", "Parking"],
      contactPhone: "+91 891 278 4400",
      active: true,
      createdAt
    },
    {
      id: "th_blr_orion",
      name: "IMOVIES Skyline — Indiranagar",
      address: "100 Feet Road, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560038",
      coordinates: { lat: 12.9716, lng: 77.6412 },
      facilities: ["Dolby Atmos", "IMAX 3D", "4DX Motion", "EV Charging"],
      contactPhone: "+91 80 4123 9900",
      active: true,
      createdAt
    }
  ];
  const basePrices = {
    REGULAR: 220,
    EXECUTIVE: 290,
    PREMIUM: 380,
    RECLINER: 560
  };
  const screens = [
    {
      id: "scr_amb_1",
      theatreId: "th_amb_hyd",
      name: "Audi 1 — Diamond Luxe",
      screenNumber: 1,
      rows: 11,
      columns: 14,
      layoutPreset: "DIAMOND",
      categories: { ...basePrices },
      cleaningBufferMinutes: 20,
      seats: generateSeatsForScreen("DIAMOND", 11, 14),
      active: true
    },
    {
      id: "scr_amb_2",
      theatreId: "th_amb_hyd",
      name: "Audi 2 — Atmos Hall",
      screenNumber: 2,
      rows: 9,
      columns: 14,
      layoutPreset: "RECTANGULAR",
      categories: { REGULAR: 190, EXECUTIVE: 260, PREMIUM: 340, RECLINER: 510 },
      cleaningBufferMinutes: 20,
      seats: generateSeatsForScreen("RECTANGULAR", 9, 14),
      active: true
    },
    {
      id: "scr_prasad_1",
      theatreId: "th_prasads_hyd",
      name: "Large Screen IMAX",
      screenNumber: 1,
      rows: 11,
      columns: 14,
      layoutPreset: "DIAMOND",
      categories: { REGULAR: 260, EXECUTIVE: 340, PREMIUM: 450, RECLINER: 680 },
      cleaningBufferMinutes: 25,
      seats: generateSeatsForScreen("DIAMOND", 11, 14),
      active: true
    },
    {
      id: "scr_vizag_1",
      theatreId: "th_vizag_inox",
      name: "Screen 1 — Coastal 3D",
      screenNumber: 1,
      rows: 10,
      columns: 12,
      layoutPreset: "DIAMOND",
      categories: { REGULAR: 180, EXECUTIVE: 240, PREMIUM: 320, RECLINER: 480 },
      cleaningBufferMinutes: 20,
      seats: generateSeatsForScreen("DIAMOND", 10, 12),
      active: true
    },
    {
      id: "scr_blr_1",
      theatreId: "th_blr_orion",
      name: "Hall 1 — Skyline IMAX",
      screenNumber: 1,
      rows: 10,
      columns: 14,
      layoutPreset: "RECTANGULAR",
      categories: { REGULAR: 280, EXECUTIVE: 360, PREMIUM: 490, RECLINER: 720 },
      cleaningBufferMinutes: 25,
      seats: generateSeatsForScreen("RECTANGULAR", 10, 14),
      active: true
    }
  ];
  const shows = [];
  let showIdx = 1;
  const movieLookup = new Map(movies.map((m) => [m.id, m]));
  const slots = [
    { start: "10:30", fmt: "2D" },
    { start: "14:15", fmt: "3D" },
    { start: "18:00", fmt: "IMAX 3D" },
    { start: "21:45", fmt: "2D" }
  ];
  const schedulePlan = [
    {
      screenId: "scr_amb_1",
      theatreId: "th_amb_hyd",
      movieIds: ["mov_rudra_te", "mov_surya_vamsam_te", "mov_rudra_te", "mov_red_signal_te"]
    },
    {
      screenId: "scr_amb_2",
      theatreId: "th_amb_hyd",
      movieIds: ["mov_zero_meridian_en", "mov_velvet_alibi_hi", "mov_chennai_tide_ta", "mov_malabar_mist_ml"]
    },
    {
      screenId: "scr_prasad_1",
      theatreId: "th_prasads_hyd",
      movieIds: ["mov_rudra_te", "mov_zero_meridian_en", "mov_rudra_te", "mov_surya_vamsam_te"]
    },
    {
      screenId: "scr_vizag_1",
      theatreId: "th_vizag_inox",
      movieIds: ["mov_red_signal_te", "mov_rudra_te", "mov_surya_vamsam_te", "mov_zero_meridian_en"]
    },
    {
      screenId: "scr_blr_1",
      theatreId: "th_blr_orion",
      movieIds: ["mov_zero_meridian_en", "mov_rudra_te", "mov_chennai_tide_ta", "mov_velvet_alibi_hi"]
    }
  ];
  const screenLookup = new Map(screens.map((s) => [s.id, s]));
  for (let dayOffset = 0; dayOffset < 5; dayOffset++) {
    const date = formatDateOffset(dayOffset);
    for (const plan of schedulePlan) {
      const screen = screenLookup.get(plan.screenId);
      plan.movieIds.forEach((movieId, idx) => {
        const movie = movieLookup.get(movieId);
        if (!movie) return;
        const slot = slots[idx];
        const endMinutes = timeToMinutes(slot.start) + movie.durationMinutes;
        const format = movie.formats.includes(slot.fmt) ? slot.fmt : movie.formats[0];
        shows.push({
          id: `show_${String(showIdx++).padStart(3, "0")}`,
          movieId,
          theatreId: plan.theatreId,
          screenId: plan.screenId,
          date,
          startTime: slot.start,
          endTime: minutesToTime(endMinutes),
          language: movie.languageLabel,
          format,
          pricing: { ...screen.categories },
          active: true,
          cancelled: false,
          createdAt
        });
      });
    }
  }
  const coupons = [
    {
      id: "cpn_telugu100",
      code: "TELUGU100",
      description: "Flat ₹100 off on Telugu cinema bookings above ₹400",
      discountType: "FLAT",
      value: 100,
      maxDiscount: 100,
      minAmount: 400,
      validFrom: formatDateOffset(-30),
      validUntil: formatDateOffset(90),
      totalLimit: 500,
      usedCount: 0,
      perUserLimit: 3,
      applicableMovieIds: movies.filter((m) => m.originalLanguage === "te").map((m) => m.id),
      applicableTheatreIds: [],
      active: true,
      createdAt
    },
    {
      id: "cpn_first20",
      code: "IMOVIES20",
      description: "20% off (up to ₹200) on all movies & screens",
      discountType: "PERCENT",
      value: 20,
      maxDiscount: 200,
      minAmount: 300,
      validFrom: formatDateOffset(-30),
      validUntil: formatDateOffset(120),
      totalLimit: 1e3,
      usedCount: 0,
      perUserLimit: 2,
      applicableMovieIds: [],
      applicableTheatreIds: [],
      active: true,
      createdAt
    },
    {
      id: "cpn_weekend150",
      code: "LUXE150",
      description: "Flat ₹150 off on orders above ₹750 at Grand Luxe & IMAX",
      discountType: "FLAT",
      value: 150,
      maxDiscount: 150,
      minAmount: 750,
      validFrom: formatDateOffset(-10),
      validUntil: formatDateOffset(60),
      totalLimit: 250,
      usedCount: 0,
      perUserLimit: 2,
      applicableMovieIds: [],
      applicableTheatreIds: ["th_amb_hyd", "th_prasads_hyd"],
      active: true,
      createdAt
    }
  ];
  return {
    users: [],
    movies,
    theatres,
    screens,
    shows,
    seatLocks: [],
    bookings: [],
    payments: [],
    refunds: [],
    tickets: [],
    coupons,
    notifications: [],
    favourites: [],
    settings: {
      seatLockMinutes: env.seatLockMinutes,
      cancellationCutoffMinutes: env.cancellationCutoffMinutes,
      cancellationFeePercent: env.cancellationFeePercent,
      convenienceFeePerTicket: env.convenienceFeePerTicket,
      taxPercent: env.taxPercent,
      maxSeatsPerBooking: env.maxSeatsPerBooking,
      adminSetupComplete: false
    },
    auditLogs: [],
    scanLogs: [],
    resetTokens: [],
    webhookEvents: []
  };
}
export {
  createInitialSeedData
};
