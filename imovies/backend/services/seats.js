const ROW_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
function generateSeatsForScreen(layoutPreset, rows, columns) {
  const seats = [];
  if (layoutPreset === "DIAMOND") {
    const rowCounts = [8, 10, 12, 14, 14, 14, 14, 12, 12, 10, 8];
    const effectiveRows2 = Math.min(Math.max(rows, 7), rowCounts.length);
    const maxCols = 14;
    for (let r = 0; r < effectiveRows2; r++) {
      const count = rowCounts[r];
      const offset = Math.floor((maxCols - count) / 2);
      const rowLetter = ROW_LETTERS[r];
      let category = "REGULAR";
      let isPremiumPlus = false;
      if (r <= 1) category = "REGULAR";
      else if (r <= 3) category = "EXECUTIVE";
      else if (r <= 6) {
        category = "PREMIUM";
        isPremiumPlus = r === 4 || r === 5;
      } else {
        category = "RECLINER";
      }
      for (let c = 0; c < count; c++) {
        const number = c + 1;
        const gridCol = offset + c + 1;
        const accessible = r === 2 && (c === 0 || c === count - 1);
        seats.push({
          seatId: `${rowLetter}${number}`,
          row: rowLetter,
          number,
          gridRow: r + 1,
          gridCol,
          category,
          isPremiumPlus,
          disabled: false,
          accessible
        });
      }
    }
    return seats;
  }
  const effectiveRows = Math.min(Math.max(rows, 4), 16);
  const effectiveCols = Math.min(Math.max(columns, 6), 18);
  for (let r = 0; r < effectiveRows; r++) {
    const rowLetter = ROW_LETTERS[r];
    let category = "REGULAR";
    let isPremiumPlus = false;
    const ratio = r / effectiveRows;
    if (ratio < 0.25) category = "REGULAR";
    else if (ratio < 0.5) category = "EXECUTIVE";
    else if (ratio < 0.8) {
      category = "PREMIUM";
      isPremiumPlus = ratio >= 0.55 && ratio < 0.72;
    } else {
      category = "RECLINER";
    }
    for (let c = 0; c < effectiveCols; c++) {
      const number = c + 1;
      seats.push({
        seatId: `${rowLetter}${number}`,
        row: rowLetter,
        number,
        gridRow: r + 1,
        gridCol: c + 1,
        category,
        isPremiumPlus,
        disabled: false,
        accessible: r === 0 && (c === 0 || c === effectiveCols - 1)
      });
    }
  }
  return seats;
}
function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
function minutesToTime(totalMinutes) {
  const normalized = (totalMinutes % 1440 + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function showsOverlap(aStart, aEnd, bStart, bEnd, cleaningBufferMinutes) {
  const aS = timeToMinutes(aStart);
  const aE = timeToMinutes(aEnd) + cleaningBufferMinutes;
  const bS = timeToMinutes(bStart);
  const bE = timeToMinutes(bEnd) + cleaningBufferMinutes;
  return aS < bE && bS < aE;
}
export {
  generateSeatsForScreen,
  minutesToTime,
  showsOverlap,
  timeToMinutes
};
