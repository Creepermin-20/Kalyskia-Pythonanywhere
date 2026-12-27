(() => {
  const SET_ALIASES = new Map([["first edition", "1ST"], ["1st", "1ST"]]);

  function tokenize(query) {
    const tokens = [];
    const pattern = /(?:[a-zA-Z]+:)?("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\S+)/g;
    let match;
    while ((match = pattern.exec(query)) !== null) tokens.push(match[0]);
    return tokens;
  }

  function unquote(value) {
    if (value.length >= 2 && ((value[0] === '"' && value.at(-1) === '"') || (value[0] === "'" && value.at(-1) === "'"))) {
      return value.slice(1, -1).replace(/\\(["'\\])/g, "$1");
    }
    return value;
  }

  function parseSearch(query) {
    const parsed = { filters: [], terms: [], errors: [] };
    for (const token of tokenize(query.trim())) {
      const separator = token.indexOf(":");
      if (separator > 0) {
        const key = token.slice(0, separator).toLowerCase();
        const raw = token.slice(separator + 1);
        if (["t", "c", "s", "r"].includes(key)) {
          if (!raw) { parsed.errors.push(`The ${key}: filter needs a value.`); continue; }
          let value = unquote(raw).trim();
          if (!value) { parsed.errors.push(`The ${key}: filter needs a value.`); continue; }
          if (key === "s") value = SET_ALIASES.get(value.toLowerCase()) || value.toUpperCase();
          parsed.filters.push({ key, value: value.toLowerCase() });
          continue;
        }
      }
      parsed.terms.push(unquote(token).toLowerCase());
    }
    return parsed;
  }

  function matchesCard(card, parsed) {
    const typeText = (card.typeline || []).join(" ").toLowerCase();
    const frameColor = String(card.frame?.color || "").toLowerCase();
    const setCode = String(card.set_code || "").toLowerCase();
    const rules = String(card["rules-text"] || "").toLowerCase();
    const name = String(card.name || "").toLowerCase();

    // All non-color filters are ANDed. Repeated c: filters form an OR group.
    const colorFilters = parsed.filters.filter(f => f.key === "c");
    if (colorFilters.length && !colorFilters.some(f => frameColor === f.value)) return false;
    for (const filter of parsed.filters) {
      if (filter.key === "c") continue;
      const haystack = filter.key === "t" ? typeText : filter.key === "s" ? setCode : rules;
      if (filter.key === "s" ? haystack !== filter.value : !haystack.includes(filter.value)) return false;
    }
    return parsed.terms.every(term => name.includes(term));
  }

  window.KalyskiaSearch = { parseSearch, matchesCard };
})();
