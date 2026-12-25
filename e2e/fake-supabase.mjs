// In-memory stand-in for the parts of Supabase the chat uses (auth user, PostgREST tables and RPC functions).
// It is NOT Supabase: it exists so the chat UI can be exercised end to end with two people (buyer and seller) without a
// real project. The real database rules are covered by supabase/tests/*.test.sql. The actor is read from the JWT 'sub'.
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const BUYER = 'b0000000-0000-0000-0000-00000000000b';
const SELLER = 'a0000000-0000-0000-0000-00000000000a';
const ADMIN = 'ad000000-0000-0000-0000-0000000000ad';
const L1 = '11111111-1111-1111-1111-111111111111';
const SH1 = '33333333-3333-3333-3333-333333333333';
const C1 = '22222222-2222-2222-2222-222222222222';

let s;
const mk = (id, title, price, status, created) => ({ id, title, description: 'x', price_centavos: price, previous_price_centavos: null, status, created_at: created, seller_id: SELLER, category_id: 'sports', subcategory_id: 'surf',
  seller: { id: SELLER, display_name: 'Seller Ben', sold_count: 0 }, condition: 'used', pickup_available: true, seller_delivery: false, is_lot: false, town: { name: 'El Nido' }, barangay: null, listing_photos: [{ path: 'u/l/0.jpg', position: 0 }] });
const activeMine = () => s.mine.filter((l) => ['available', 'reserved'].includes(l.status)).length;
const reset = () => {
  s = {
    listing: { id: L1, title: 'Scooter 125cc', price_centavos: 4800000, status: 'available', seller_id: SELLER, sold_to: null, category_id: 'vehicles', listing_photos: [], town: { name: 'El Nido' }, barangay: null, seller: { id: SELLER, display_name: 'Seller Ben', sold_count: 0 }, description: 'Good condition', condition: 'used', pickup_available: true, seller_delivery: false, is_lot: false, location_text: null },
    conv: { id: C1, listing_id: L1, buyer_id: BUYER, seller_id: SELLER },
    profiles: { [BUYER]: { id: BUYER, display_name: 'Buyer Ana', sold_count: 0, created_at: '2026-01-10T00:00:00Z' }, [SELLER]: { id: SELLER, display_name: 'Seller Ben', onboarded: true, sold_count: 0, created_at: '2026-01-10T00:00:00Z' } },
    mine: [
      mk('f1000000-0000-0000-0000-000000000001', 'Surfboard 6ft', 350000, 'available', '2026-03-05'),
      mk('f2000000-0000-0000-0000-000000000002', 'Rice cooker', 90000, 'reserved', '2026-03-04'),
      mk('f3000000-0000-0000-0000-000000000003', 'Standing fan', 120000, 'paused', '2026-03-03'),
      mk('f4000000-0000-0000-0000-000000000004', 'Old phone', 500000, 'sold', '2026-03-02'),
      mk('f5000000-0000-0000-0000-000000000005', 'Desk lamp', 40000, 'paused', '2026-03-01'),
    ], mineLimit: 3,
    notifs: [
      { id: 'f0000000-0000-0000-0000-000000000001', user_id: SELLER, type: 'new_offer', body: 'Surfboard 6ft', link: '/chat/22222222-2222-2222-2222-222222222222', read_at: null, created_at: '2026-03-05T10:00:00Z' },
      { id: 'f0000000-0000-0000-0000-000000000002', user_id: SELLER, type: 'new_message', body: 'Available pa po?', link: 'https://evil.example', read_at: null, created_at: '2026-03-05T09:00:00Z' },
      { id: 'f0000000-0000-0000-0000-000000000003', user_id: SELLER, type: 'meetup', body: 'Beach', link: '/inbox', read_at: '2026-03-04T10:00:00Z', created_at: '2026-03-04T09:00:00Z' },
    ],
    shop: { id: SH1, owner_id: SELLER, name: 'Surf Shack', description: 'Boards and repairs', location_text: 'Near the market', opening_hours: '9-5', contact: null, logo_path: null, cover_path: null, town: { name: 'El Nido' } },
    follows: [],
    messages: [], offers: [], meetups: [], reviews: [], reports: [], blocks: [], log: [],
  };
};
reset();
const now = () => new Date().toISOString();
const actorOf = (req) => { try { const t = (req.headers.authorization || '').replace('Bearer ', ''); return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).sub; } catch { return null; } };
const bad = (res, code, message, pg = '42501') => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify({ message, code: pg, details: null, hint: null })); };
const ok = (res, body, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(body === undefined ? '' : JSON.stringify(body)); };
const open = () => ['available', 'reserved'].includes(s.listing.status);
const addMsg = (sender, kind, body, ref) => s.messages.push({ id: randomUUID(), conversation_id: C1, sender_id: sender, kind, body: body ?? null, ref_id: ref ?? null, read_at: null, created_at: now() });

const rpc = {
  start_conversation: (me) => (open() ? C1 : null),
  mark_read: (me) => { s.messages.forEach((m) => { if (m.sender_id !== me && !m.read_at) m.read_at = now(); }); return null; },
  delete_message: (me, a) => { const m = s.messages.find((x) => x.id === a.p_message && x.sender_id === me); if (m) { m.body = null; m.deleted_at = now(); } return null; },
  create_offer: (me, a) => {
    if (me !== BUYER) throw new Error('own_listing');
    if (!open()) throw new Error('listing_unavailable');
    if (!(a.p_amount_centavos > 0 && a.p_amount_centavos < s.listing.price_centavos)) throw new Error('invalid_amount');
    if (s.offers.some((o) => o.status === 'PENDING')) throw new Error('duplicate key value violates unique constraint "one_pending_offer"');
    const o = { id: randomUUID(), listing_id: L1, buyer_id: BUYER, seller_id: SELLER, conversation_id: C1, parent_offer_id: null, made_by: 'buyer',
      original_price_centavos: s.listing.price_centavos, offer_price_centavos: a.p_amount_centavos, message: a.p_message, status: 'PENDING', created_at: now(), expires_at: new Date(Date.now() + 48 * 3600e3).toISOString() };
    s.offers.push(o); addMsg(me, 'offer', null, o.id); return o.id;
  },
  respond_to_offer: (me, a) => {
    const o = s.offers.find((x) => x.id === a.p_offer); if (!o) throw new Error('offer_not_found');
    const maker = o.made_by === 'buyer' ? o.buyer_id : o.seller_id; const recipient = o.made_by === 'buyer' ? o.seller_id : o.buyer_id;
    if (o.status !== 'PENDING') throw new Error('offer_not_pending');
    if (a.p_action === 'cancel') { if (me !== maker) throw new Error('only_maker_can_cancel'); o.status = 'CANCELLED'; return o.id; }
    if (me !== recipient) throw new Error('only_recipient_can_respond');
    if (a.p_action === 'accept') { o.status = 'ACCEPTED'; return o.id; }   // never touches the listing status
    if (a.p_action === 'decline') { o.status = 'DECLINED'; return o.id; }
    if (a.p_action === 'counter') {
      if (!(a.p_amount_centavos > 0 && a.p_amount_centavos < s.listing.price_centavos)) throw new Error('invalid_amount');
      o.status = 'COUNTERED';
      const n = { ...o, id: randomUUID(), parent_offer_id: o.id, made_by: o.made_by === 'buyer' ? 'seller' : 'buyer', offer_price_centavos: a.p_amount_centavos, status: 'PENDING', created_at: now(), message: null };
      s.offers.push(n); addMsg(me, 'offer', null, n.id); return n.id;
    }
    throw new Error('invalid_action');
  },
  propose_meetup: (me, a) => {
    if (new Date(a.p_when).getTime() <= Date.now()) throw new Error('date_in_past');
    const m = { id: randomUUID(), conversation_id: C1, proposed_by: me, place_text: a.p_place, scheduled_at: a.p_when, status: 'proposed', created_at: now() };
    s.meetups.push(m); addMsg(me, 'meetup', null, m.id); return m.id;
  },
  respond_meetup: (me, a) => {
    const m = s.meetups.find((x) => x.id === a.p_meetup); if (!m || m.status !== 'proposed') throw new Error('not_pending');
    if (a.p_action === 'cancel' && me === m.proposed_by) m.status = 'cancelled';
    else if (['accept', 'decline'].includes(a.p_action) && me !== m.proposed_by) m.status = a.p_action === 'accept' ? 'accepted' : 'declined';
    else throw new Error('invalid_action');
    return null;
  },
  my_entitlements: () => [{ plan: s.plan ?? 'free', listing_limit: s.mineLimit, active_listings: activeMine(), credits: 0 }],
  remove_my_listing: (me, a) => {
    const l = s.mine.find((x) => x.id === a.p_listing); if (!l || l.seller_id !== me) throw new Error('not_owner');
    if (!['available', 'reserved', 'paused'].includes(l.status)) throw new Error('not_removable');
    l.status = 'removed'; return null;
  },
  mark_sold: (me, a) => {
    const mine = s.mine.find((x) => x.id === a.p_listing);
    if (mine) { if (!['available', 'reserved'].includes(mine.status)) throw new Error('not_sellable'); mine.status = 'sold'; mine.sold_to = a.p_buyer; return null; }
    if (me !== SELLER) throw new Error('not_owner');
    if (!open()) throw new Error('not_sellable');
    s.listing.status = 'sold'; s.listing.sold_to = a.p_buyer;
    s.offers.filter((o) => o.status === 'PENDING').forEach((o) => (o.status = 'CANCELLED'));
    s.profiles[SELLER].sold_count += 1; return null;
  },
  start_island_break: (me, a) => { (s.profiles[me] ??= { id: me }).vacation_until = a.p_until; return null; },
  end_island_break: (me) => { (s.profiles[me] ??= { id: me }).vacation_until = null; return null; },
  is_admin: (me) => me === ADMIN,
  my_blocked_users: (me) => s.blocks.filter((b) => b.blocker_id === me).map((b) => ({ user_id: b.blocked_id, display_name: s.profiles[b.blocked_id]?.display_name ?? null, blocked_at: b.created_at })),
  admin_report_queue: (me) => {
    if (me !== ADMIN) return [];
    return s.reports.filter((r) => r.status === 'open').map((r) => ({ report_id: r.id, created_at: r.created_at, reason: r.reason, details: r.details, target_type: r.target_type, target_id: r.target_id,
      target_label: r.target_type === 'listing' ? s.listing.title : s.profiles[r.target_id]?.display_name, owner_id: SELLER, owner_name: s.profiles[SELLER].display_name,
      reporter_name: s.profiles[r.reporter_id]?.display_name ?? null, open_on_target: s.reports.filter((x) => x.status === 'open' && x.target_id === r.target_id).length, listing_status: s.listing.status }));
  },
  moderate_report: (me, a) => {
    if (me !== ADMIN) throw new Error('not_admin');
    const r = s.reports.find((x) => x.id === a.p_report); if (!r || r.status !== 'open') throw new Error('already_handled');
    if (a.p_action === 'dismiss') r.status = 'dismissed';
    else if (a.p_action === 'remove') { s.listing.status = 'removed'; r.status = 'removed'; }
    else if (a.p_action === 'flag') { s.listing.flagged = true; r.status = 'flagged'; }
    else if (a.p_action === 'ban') { s.profiles[SELLER].banned = true; s.listing.status = 'removed'; r.status = 'user_blocked'; }
    else throw new Error('invalid_action');
    return null;
  },
  my_inbox: (me) => {
    const last = s.messages.at(-1);
    return [{ conversation_id: C1, listing_id: L1, listing_title: s.listing.title, listing_status: s.listing.status, listing_price_centavos: s.listing.price_centavos,
      other_id: me === BUYER ? SELLER : BUYER, other_name: s.profiles[me === BUYER ? SELLER : BUYER].display_name, other_avatar: null, listing_photo: null, i_am_seller: me === SELLER, last_body: last?.body ?? null, last_kind: last?.kind ?? null,
      last_at: last?.created_at ?? now(), unread: s.messages.filter((m) => m.sender_id !== me && !m.read_at).length }];
  },
};

const table = (name, req, url) => {
  const single = (req.headers.accept || '').includes('vnd.pgrst.object');
  const pick = (rows) => (single ? rows[0] : rows);
  const id = /[?&]id=eq\.([0-9a-f-]+)/.exec(url)?.[1];
  switch (name) {
    case 'conversations': return pick([s.conv]);
    case 'listings': {
      if (/seller_id=eq\./.test(url)) return s.mine.filter((l) => l.status !== 'removed');
      const m = s.mine.find((l) => l.id === id); if (m) return pick([m]);
      return pick([s.listing]);
    }
    case 'shops': return pick(id === SH1 || /owner_id=eq\./.test(url) && url.includes(SELLER) ? [s.shop] : []);
    case 'shop_follows': return pick(s.follows.filter((f) => !/user_id=eq\./.test(url) || url.includes(f.user_id)));
    case 'notifications': return s.notifs.filter((n) => n.user_id === actorOf(req) );
    case 'plans': return [{ code: 'free', price_centavos: 0, monthly_credits: 0, listing_limit: 7, has_storefront: false }, { code: 'plus', price_centavos: 14900, monthly_credits: 2, listing_limit: 20, has_storefront: false }, { code: 'business', price_centavos: 89900, monthly_credits: 4, listing_limit: 30, has_storefront: true }];
    case 'places': return pick([{ id: 1 }]);
    case 'profiles': return pick([s.profiles[id] ?? s.profiles[BUYER]]);
    case 'messages': return /order=created_at\.desc/.test(url) ? [...s.messages].reverse() : s.messages;
    case 'offers': return s.offers;
    case 'meetups': return s.meetups;
    case 'blocks': return s.blocks;
    case 'reviews': return s.reviews.filter((r) => !/author_id=eq\./.test(url) || url.includes(r.author_id));
    default: return [];
  }
};


// ---- additions for the /app audit (additive: nothing above this line changed) ----
// A bigger catalogue for search ("ver más", filters, categories), favourites, listing inserts, profile edits.
const catalog = () => {
  if (s.catalog) return s.catalog;
  const cats = [['gadgets', 'phones'], ['sports', 'surf'], ['vehicles', 'scooters']];
  s.catalog = [s.listing, ...Array.from({ length: 44 }, (_, i) => {
    const [c, sub] = cats[i % 3];
    return { ...mk(`c${String(i).padStart(7, '0')}-0000-0000-0000-000000000000`, `Catalog item ${i + 1}`, (i + 1) * 100000, 'available', `2026-02-${String((i % 27) + 1).padStart(2, '0')}`), category_id: c, subcategory_id: sub, condition: i % 2 ? 'used' : 'brand_new' };
  })];
  return s.catalog;
};
const qs = (url) => new URL(url, 'http://x').searchParams;
const searchListings = (url) => {
  const p = qs(url); let rows = catalog().filter((l) => ['available', 'reserved'].includes(l.status));
  const f = (k) => p.get(k);
  if (f('category_id')?.startsWith('eq.')) rows = rows.filter((l) => l.category_id === f('category_id').slice(3));
  if (f('subcategory_id')?.startsWith('eq.')) rows = rows.filter((l) => l.subcategory_id === f('subcategory_id').slice(3));
  if (f('condition')?.startsWith('eq.')) rows = rows.filter((l) => l.condition === f('condition').slice(3));
  if (f('price_centavos')?.startsWith('lte.')) rows = rows.filter((l) => l.price_centavos <= Number(f('price_centavos').slice(4)));
  if (f('pickup_available') === 'eq.true') rows = rows.filter((l) => l.pickup_available);
  if (f('seller_delivery') === 'eq.true') rows = rows.filter((l) => l.seller_delivery);
  const t = f('title'); if (t?.startsWith('ilike.')) { const needle = t.slice(6).replace(/[%*]/g, '').replace(/\\/g, '').toLowerCase(); rows = rows.filter((l) => l.title.toLowerCase().includes(needle)); }
  const ord = f('order') ?? 'created_at.desc';
  const [col, dir] = ord.split('.'); rows = [...rows].sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === 'asc' ? 1 : -1));
  const total = rows.length; return { rows: rows.slice(0, Number(f('limit') ?? 1000)), total };
};

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || '*'); res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = req.url; const me = actorOf(req);
  let body = ''; for await (const c of req) body += c;
  let json = {}; try { json = body ? JSON.parse(body) : {}; } catch { /* multipart (storage uploads) */ }

  if (url === '/__reset') { reset(); return ok(res, { ok: true }); }
  if (url === '/__state') return ok(res, s);
  if (url === '/__caps') return ok(res, { v: 2 });
  if (url === '/__unconfirmed') { s.unconfirmed = json.ids ?? []; return ok(res, { ok: true }); }
  if (url.startsWith('/auth/v1/user')) return me ? ok(res, { id: me, aud: 'authenticated', role: 'authenticated', email: 'x@y.co', ...(s.unconfirmed?.includes(me) ? {} : { email_confirmed_at: '2026-01-01T00:00:00Z' }) }) : bad(res, 401, 'no session');
  if (url.startsWith('/rest/v1/categories')) return ok(res, [{ id: 'gadgets' }]);
  if (url.startsWith('/rest/v1/rpc/')) {
    if (!me) return bad(res, 401, 'no session');
    if (s.fail && (s.fail.includes('*') || s.fail.includes('rpc'))) return bad(res, 500, 'simulated outage', 'XX000');
    const fn = url.split('/rpc/')[1].split('?')[0];
    try { return ok(res, rpc[fn](me, json)); } catch (e) { return bad(res, 400, e.message); }
  }
  const m = /^\/rest\/v1\/([a-z_]+)/.exec(url);
  if (m && s.fail && (s.fail.includes('*') || s.fail.includes(m[1])) && req.method !== 'OPTIONS') return bad(res, 500, 'simulated outage', 'XX000');
  if (m && req.method === 'HEAD' && m[1] === 'notifications') {
    const n = s.notifs.filter((x) => x.user_id === me && (!/read_at=is\.null/.test(url) || !x.read_at)).length;
    res.writeHead(200, { 'content-range': `*/${n}` }); return res.end();
  }
  if (m && req.method === 'PATCH' && m[1] === 'notifications') {
    if (!me) return bad(res, 401, 'no session');
    const nid = /id=eq\.([0-9a-f-]+)/.exec(url)?.[1];
    s.notifs.filter((x) => x.user_id === me && (nid ? x.id === nid : !x.read_at)).forEach((x) => { x.read_at = json.read_at; });
    return ok(res, undefined, 204);
  }
  // ---- additions ----
  if (m && req.method === 'GET' && m[1] === 'listings' && (req.headers.prefer ?? '').includes('count=exact') && /status=in\./.test(url) && !/seller_id=eq\./.test(url)) {
    const { rows, total } = searchListings(url);
    res.writeHead(200, { 'content-type': 'application/json', 'content-range': `0-${Math.max(0, rows.length - 1)}/${total}` }); return res.end(JSON.stringify(rows));
  }
  if (m && req.method === 'GET' && m[1] === 'shop_follows' && /shop(:|%3A)shops/i.test(url)) {
    return ok(res, s.follows.filter((f) => f.user_id === me).map((f) => ({ created_at: now(), ...f, shop: { ...s.shop, town: s.shop.town } })));
  }
  if (m && req.method === 'GET' && m[1] === 'shops' && /limit=60/.test(url) && !/[?&]id=eq/.test(url)) return ok(res, [s.shop]); // search > Shops tab
  if (m && m[1] === 'favorites') {
    s.favs ??= [];
    if (req.method === 'GET') {
      const lid = /listing_id=in\.\(([^)]*)\)/.exec(decodeURIComponent(url))?.[1]?.split(',');
      const eqLid = /listing_id=eq\.([0-9a-f-]+)/.exec(url)?.[1];
      let rows = s.favs.filter((f) => f.user_id === me);
      if (lid) rows = rows.filter((f) => lid.includes(f.listing_id));
      if (eqLid) rows = rows.filter((f) => f.listing_id === eqLid);
      return ok(res, rows.map((f) => ({ ...f, listing: [...catalog(), ...s.mine].find((l) => l.id === f.listing_id) })));
    }
    if (req.method === 'POST') { if (!me) return bad(res, 401, 'no session'); if (s.favs.some((f) => f.user_id === me && f.listing_id === json.listing_id)) return bad(res, 409, 'duplicate', '23505'); s.favs.push({ created_at: now(), ...json }); return ok(res, undefined, 201); }
    if (req.method === 'DELETE') { const lid = /listing_id=eq\.([0-9a-f-]+)/.exec(url)?.[1]; s.favs = s.favs.filter((f) => !(f.user_id === me && f.listing_id === lid)); return ok(res, undefined, 204); }
  }
  if (m && req.method === 'POST' && m[1] === 'listings') {
    if (!me) return bad(res, 401, 'no session');
    if (s.mine.some((l) => l.id === json.id)) return bad(res, 409, 'duplicate key value', '23505');
    if (/prohibited/i.test(json.title ?? '')) return bad(res, 400, 'prohibited_item', 'P0001');
    if (activeMine() >= s.mineLimit) return bad(res, 400, 'listing_limit_reached', 'P0001');
    s.mine.unshift({ ...mk(json.id, json.title, json.price_centavos, 'available', now()), ...json, seller_id: me, listing_photos: [] }); return ok(res, undefined, 201);
  }
  if (m && req.method === 'POST' && m[1] === 'listing_photos') {
    const rows = Array.isArray(json) ? json : [json];
    rows.forEach((r) => { const l = s.mine.find((x) => x.id === r.listing_id); if (l) l.listing_photos.push({ path: r.path, position: r.position }); });
    return ok(res, undefined, 201);
  }
  if (m && req.method === 'PATCH' && m[1] === 'profiles') {
    if (!me) return bad(res, 401, 'no session');
    s.profiles[me] = { ...(s.profiles[me] ?? { id: me }), ...json }; return ok(res, undefined, 204);
  }
  if (url.startsWith('/storage/v1/') && ['POST', 'PUT'].includes(req.method)) { s.uploads = (s.uploads ?? 0) + 1; return ok(res, { Key: 'x', Id: 'x' }); }
  if (url === '/__notif') { s.notifs.push({ id: randomUUID(), read_at: null, created_at: now(), ...json }); return ok(res, { ok: true }); }
  if (url === '/__fail') { s.fail = json.on ? json.tables ?? ['*'] : null; return ok(res, { ok: true }); }
  if (m && req.method === 'GET') return ok(res, table(m[1], req, url));
  if (m && req.method === 'POST') {
    if (!me) return bad(res, 401, 'no session');
    if (m[1] === 'messages') {
      if (!open()) return bad(res, 403, 'new row violates row-level security policy for table "messages"');
      if (json.sender_id !== me || json.kind !== 'text') return bad(res, 403, 'new row violates row-level security policy');
      s.messages.push({ id: randomUUID(), read_at: null, created_at: now(), ref_id: null, ...json }); return ok(res, undefined, 201);
    }
    if (m[1] === 'reports') {
      if (json.reason === 'other' && String(json.details ?? '').trim().length < 3) return bad(res, 400, 'violates check constraint', '23514');
      if (s.reports.some((r) => r.status === 'open' && r.reporter_id === me && r.target_type === json.target_type && r.target_id === json.target_id)) return bad(res, 409, 'duplicate key value violates unique constraint "one_open_report"', '23505');
      s.reports.push({ id: randomUUID(), status: 'open', created_at: now(), ...json }); return ok(res, undefined, 201);
    }
    if (m[1] === 'shop_follows') { s.follows.push({ ...json }); return ok(res, undefined, 201); }
    if (m[1] === 'blocks') {
      if (s.blocks.some((b) => b.blocker_id === me && b.blocked_id === json.blocked_id)) return bad(res, 409, 'duplicate key', '23505');
      s.blocks.push({ created_at: now(), ...json }); return ok(res, undefined, 201);
    }
    if (m[1] === 'reviews') {
      if (s.listing.sold_to !== me) return bad(res, 403, 'new row violates row-level security policy for table "reviews"');
      s.reviews.push({ id: randomUUID(), created_at: now(), ...json }); return ok(res, undefined, 201);
    }
  }
  if (m && req.method === 'PATCH' && m[1] === 'listings') {
    const lid = /id=eq\.([0-9a-f-]+)/.exec(url)?.[1]; const l = s.mine.find((x) => x.id === lid);
    if (lid === s.listing.id && me === SELLER && !l) { if (['available', 'reserved'].includes(json.status)) s.listing.status = json.status; return ok(res, req.headers.prefer?.includes('return=representation') ? { status: s.listing.status } : undefined, req.headers.prefer?.includes('return=representation') ? 200 : 204); }
    if (!l || l.seller_id !== me) return bad(res, 404, 'not found', 'PGRST116');
    if (['sold', 'removed'].includes(l.status)) return bad(res, 403, 'sold or removed listings cannot be edited');
    const wasActive = ['available', 'reserved'].includes(l.status);
    if (json.status && ['available', 'reserved'].includes(json.status) && !wasActive && activeMine() >= s.mineLimit) return bad(res, 400, 'listing_limit_reached', 'P0001');
    if (typeof json.price_centavos === 'number') {
      if (json.price_centavos < l.price_centavos) json.previous_price_centavos = l.price_centavos;
      else if (json.price_centavos > l.price_centavos) json.previous_price_centavos = null;
    }
    const { town_id, barangay_id, category_id, ...rest } = json; Object.assign(l, rest, category_id ? { category_id } : {});
    return ok(res, undefined, 204);
  }
  if (m && req.method === 'DELETE' && m[1] === 'shop_follows') { s.follows = s.follows.filter((f) => f.user_id !== me); return ok(res, undefined, 204); }
  if (m && req.method === 'PATCH' && m[1] === 'shops') { if (me !== SELLER) return bad(res, 404, 'not found', 'PGRST116'); Object.assign(s.shop, json); return ok(res, undefined, 204); }
  if (m && req.method === 'DELETE' && m[1] === 'blocks') { const bid = /blocked_id=eq\.([0-9a-f-]+)/.exec(url)?.[1]; s.blocks = s.blocks.filter((b) => !(b.blocker_id === me && b.blocked_id === bid)); return ok(res, undefined, 204); }
  ok(res, {});
});
const PORT = Number(process.env.FAKE_PORT ?? 54321);
server.listen(PORT, () => console.log(`fake supabase on :${PORT}`));
