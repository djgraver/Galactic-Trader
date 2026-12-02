/* Galactic Trader 12. Part 56: the save format.
   The game state is a graph, not a tree: in a hot-seat game every captain shares one set of markets, rivals and shares,
   and each captain points back at the game. So objects are written once into a table and referred to by number. */
var GSAVE = (function () {
  var has = Object.prototype.hasOwnProperty;
  function pack(root) {
    var ids = new Map(), out = [];
    function enc(v, path) {
      if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
      if (typeof v === 'number') return isFinite(v) ? v : { $n: String(v) };
      if (v === undefined) return { $u: 1 };
      if (typeof v === 'function') throw new Error('Cannot save a function at ' + path);
      if (typeof v !== 'object') throw new Error('Cannot save ' + typeof v + ' at ' + path);
      if (ids.has(v)) return { $r: ids.get(v) };
      if (v instanceof Map || v instanceof Set || ArrayBuffer.isView(v)) throw new Error('Cannot save a ' + v.constructor.name + ' at ' + path);
      var id = out.length; ids.set(v, id); out.push(null);
      var o;
      if (Array.isArray(v)) { o = []; for (var i = 0; i < v.length; i++) o.push(enc(v[i], path + '[' + i + ']')); o = { $a: o }; }
      else { o = {}; for (var k in v) if (has.call(v, k)) o[k] = enc(v[k], path + '.' + k); }
      out[id] = o;
      return { $r: id };
    }
    var r = enc(root, 'root');
    return { o: out, r: r };
  }
  function unpack(d) {
    var shells = d.o.map(function (x) { return x && x.$a ? [] : {}; });
    function dec(v) {
      if (v && typeof v === 'object') { if (has.call(v, '$r')) return shells[v.$r]; if (has.call(v, '$n')) return Number(v.$n); if (has.call(v, '$u')) return undefined; }
      return v;
    }
    d.o.forEach(function (x, i) { var s = shells[i]; if (x.$a) x.$a.forEach(function (e, k) { s[k] = dec(e); }); else for (var k in x) if (has.call(x, k)) s[k] = dec(x[k]); });
    return dec(d.r);
  }
  /* a game: the players point back at it through a hidden 'game' property, and the race target lives in GT.CFG */
  function packGame(G) { return pack(G); }
  function unpackGame(d, GT) {
    var G = unpack(d);
    G.players.forEach(function (s) { Object.defineProperty(s, 'game', { value: G, enumerable: false, writable: true }); });
    if (GT && G.target) GT.CFG.WIN = G.target;
    return G;
  }
  return { pack: pack, unpack: unpack, packGame: packGame, unpackGame: unpackGame };
})();
if (typeof module !== 'undefined') module.exports = GSAVE;
