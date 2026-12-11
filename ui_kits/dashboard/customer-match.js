/* BWP Vantage — customer name matching for Excel imports.
   Shared by the data editor (import) and the customer database (alias editing).

   A row in an imported sheet is linked to a customer in this order:
     1. รหัสลูกค้า (customer code) that exists in customersDB
     2. the exact full name
     3. a registered alias (ชื่อย่อ / ชื่ออื่น) of a customer
     4. the name with company boilerplate removed (บริษัท, จำกัด, (มหาชน), …),
        only when exactly one customer matches — never a guess between two
   Anything else stays as written and is reported as a new customer.
   The dashboard therefore always stores and shows the full name. */
(function () {
  // Boilerplate that differs between "บริษัท หาดทิพย์ จำกัด (มหาชน)" and "หาดทิพย์".
  // Deliberately short: stripping real words (e.g. อุตสาหกรรม) would merge different firms.
  var NOISE = /บริษัท|บจก\.?|บมจ\.?|หจก\.?|ห้างหุ้นส่วนจำกัด|ห้างหุ้นส่วนสามัญ|ห้างหุ้นส่วน|จำกัด|\(?มหาชน\)?|\(?ประเทศไทย\)?|\bpublic\b|\bcompany\b|\blimited\b|\bco\b\.?|\bltd\b\.?|\(?thailand\)?/gi;

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(NOISE, '').replace(/[\s.,()\[\]\-_'"&ฯ]/g, '');
  }

  function aliasesOf(c) {
    if (!c || typeof c !== 'object') return [];
    var a = c.aliases;
    if (typeof a === 'string') a = a.split(',');
    return Array.isArray(a) ? a.map(function (x) { return String(x || '').trim(); }).filter(Boolean) : [];
  }

  // customersDB: [{ name, id, aliases }], extraNames: names already in the sales data
  function build(customersDB, extraNames) {
    var byId = {}, exact = {}, byAlias = {}, byAliasNorm = {}, byNorm = {};
    function addNorm(key, name) {
      if (!key) return;
      var list = byNorm[key] || (byNorm[key] = []);
      if (list.indexOf(name) < 0) list.push(name);
    }
    (customersDB || []).forEach(function (c) {
      var name = String((c && typeof c === 'object') ? c.name : c || '').trim();
      if (!name) return;
      exact[name] = name;
      if (c && c.id != null && c.id !== '') byId[String(c.id).trim()] = name;
      addNorm(norm(name), name);
      aliasesOf(c).forEach(function (a) { byAlias[a] = name; byAliasNorm[norm(a)] = name; });
    });
    (extraNames || []).forEach(function (n) {
      var name = String(n || '').trim();
      if (!name || exact[name]) return;
      exact[name] = name;
      addNorm(norm(name), name);
    });

    // -> { name, how: 'code'|'exact'|'alias'|'similar'|'ambiguous'|'new', candidates? }
    function resolve(rawName, code) {
      var name = String(rawName || '').trim();
      var c = code == null ? '' : String(code).trim();
      // รหัสของแถวที่เป็นชื่อย่อของลูกค้ารายอื่น (เช่น รหัสเก่า) ให้ไปที่ชื่อเต็ม
      if (c && byId[c]) { var full = byAlias[byId[c]] || byId[c]; return { name: full, how: full === name ? 'exact' : 'code' }; }
      if (exact[name] && !byAlias[name]) return { name: name, how: 'exact' };
      if (byAlias[name]) return { name: byAlias[name], how: 'alias' };
      var k = norm(name);
      if (k && byAliasNorm[k]) return { name: byAliasNorm[k], how: 'alias' };
      var hits = (k && byNorm[k]) || [];
      if (hits.length === 1) return { name: hits[0], how: hits[0] === name ? 'exact' : 'similar' };
      if (hits.length > 1) return { name: name, how: 'ambiguous', candidates: hits.slice() };
      return { name: name, how: 'new' };
    }
    return { resolve: resolve };
  }

  window.BWP_CUSTMATCH = { norm: norm, build: build, aliasesOf: aliasesOf };
})();
