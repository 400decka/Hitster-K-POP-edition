// K-Pop Beatline — Unified Song Catalog Merger (1992–2025)
// Combines per-generation catalogs (songs-gen1.js through songs-gen5.js) into window.KpopBeatline.SONGS.

window.KpopBeatline = window.KpopBeatline || {};

(function () {
  const GENERATIONS = ['1st Gen', '2nd Gen', '3rd Gen', '4th Gen', '5th Gen'];
  const buckets = [
    window.KpopBeatline.SONGS_GEN1 || [],
    window.KpopBeatline.SONGS_GEN2 || [],
    window.KpopBeatline.SONGS_GEN3 || [],
    window.KpopBeatline.SONGS_GEN4 || [],
    window.KpopBeatline.SONGS_GEN5 || []
  ];

  const seenIds = new Set();
  const merged = [];

  for (const list of buckets) {
    for (const song of list) {
      if (!song || !song.id || seenIds.has(song.id)) continue;
      seenIds.add(song.id);
      merged.push(song);
    }
  }

  merged.sort((a, b) => a.year - b.year || a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title));

  window.KpopBeatline.GENERATIONS = GENERATIONS;
  window.KpopBeatline.SONGS = merged;
})();
