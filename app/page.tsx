'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function FamilyHub() {
  const [members, setMembers] = useState<any[]>([]);
  const [activeId, setActiveId] = useState('dave');
  const [tab, setTab] = useState<'tonight' | 'bath_laundry' | 'groceries' | 'chores' | 'more'>('tonight');
  const [editingProfile, setEditingProfile] = useState(false);

  // Core data states
  const [dinners, setDinners] = useState<any[]>([]);
  const [votes, setVotes] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [groceries, setGroceries] = useState<any[]>([]);
  const [chores, setChores] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);

  // Form inputs
  const [dinnerInput, setDinnerInput] = useState('');
  const [dairyFree, setDairyFree] = useState(false);
  const [dinnerNote, setDinnerNote] = useState('');
  const [groceryInput, setGroceryInput] = useState('');
  const [choreInput, setChoreInput] = useState('');
  const [eventInput, setEventInput] = useState('');
  const [recipeTitle, setRecipeTitle] = useState('');
  const [recipeIngredients, setRecipeIngredients] = useState('');
  const [carName, setCarName] = useState('2021 GMC Acadia Denali');
  const [carService, setCarService] = useState('');
  const [carMiles, setCarMiles] = useState('');
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billType, setBillType] = useState<'bill' | 'allowance' | 'money_request'>('allowance');

  const activeUser = members.find((m) => m.member_id === activeId) || {
    member_id: 'dave',
    display_name: 'Dave',
    role: 'household',
    color_hex: '#2563eb',
    emoji: '⚡',
    tagline: '',
    dinner_status: 'in',
  };

  async function loadAll() {
    const [mRes, dRes, vRes, sRes, gRes, cRes, eRes, rRes, vehRes, lRes] = await Promise.all([
      supabase.from('hub_member_state').select('*').order('member_id'),
      supabase.from('dinner_options').select('*').order('created_at', { ascending: false }),
      supabase.from('hub_votes').select('*'),
      supabase.from('resource_slots').select('*').order('end_time', { ascending: false }),
      supabase.from('grocery_items').select('*').order('created_at', { ascending: false }),
      supabase.from('chores').select('*').order('id', { ascending: true }),
      supabase.from('family_events').select('*').order('event_start', { ascending: true }),
      supabase.from('recipes').select('*').order('id', { ascending: false }),
      supabase.from('vehicle_logs').select('*').order('service_date', { ascending: false }),
      supabase.from('member_ledger').select('*').order('created_at', { ascending: false }),
    ]);

    if (mRes.data && mRes.data.length > 0) setMembers(mRes.data);
    if (dRes.data) setDinners(dRes.data);
    if (vRes.data) setVotes(vRes.data);
    if (sRes.data) setSlots(sRes.data);
    if (gRes.data) setGroceries(gRes.data);
    if (cRes.data) setChores(cRes.data);
    if (eRes.data) setEvents(eRes.data);
    if (rRes.data) setRecipes(rRes.data);
    if (vehRes.data) setVehicles(vehRes.data);
    if (lRes.data) setLedger(lRes.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  // Dinner Status (Exception-only: defaults to 'in')
  async function setDinnerStatus(status: 'in' | 'late' | 'out') {
    await supabase
      .from('hub_member_state')
      .update({ dinner_status: status, dinner_note: status === 'in' ? '' : dinnerNote })
      .eq('member_id', activeUser.member_id);
    setDinnerNote('');
    loadAll();
  }

  // Dinner Poll + Thumbs Up / Down
  async function addDinner(e: React.FormEvent) {
    e.preventDefault();
    if (!dinnerInput.trim()) return;
    await supabase.from('dinner_options').insert({
      title: `${dinnerInput.trim()} (${activeUser.display_name})`,
      dairy_free: dairyFree,
    });
    setDinnerInput('');
    setDairyFree(false);
    loadAll();
  }

  async function castVote(optionId: string, voteVal: 1 | -1) {
    const existing = votes.find((v) => v.option_id === optionId && v.member_id === activeUser.member_id);
    if (existing && existing.vote === voteVal) {
      await supabase.from('hub_votes').delete().eq('option_id', optionId).eq('member_id', activeUser.member_id);
    } else {
      await supabase.from('hub_votes').upsert({
        option_id: optionId,
        member_id: activeUser.member_id,
        vote: voteVal,
      });
    }
    loadAll();
  }

  async function toggleLockDinner(id: string, current: boolean) {
    await supabase.from('dinner_options').update({ is_locked: !current }).eq('id', id);
    loadAll();
  }

  // Bathroom & Laundry Timers
  async function startTimer(resource_type: 'primary_bath' | 'kids_bath' | 'laundry', mins: number, label: string) {
    const now = new Date();
    const end = new Date(now.getTime() + mins * 60000);
    await supabase.from('resource_slots').insert({
      resource_type,
      member_id: activeUser.member_id,
      label: `${activeUser.display_name}: ${label} (${mins}m)`,
      start_time: now.toISOString(),
      end_time: end.toISOString(),
      is_live_timer: true,
    });
    loadAll();
  }

  // Groceries
  async function addGrocery(e: React.FormEvent) {
    e.preventDefault();
    if (!groceryInput.trim()) return;
    await supabase.from('grocery_items').insert({
      item_name: groceryInput.trim(),
      member_id: activeUser.member_id,
      is_ordered: false,
    });
    setGroceryInput('');
    loadAll();
  }

  async function toggleGrocery(id: string, current: boolean) {
    await supabase.from('grocery_items').update({ is_ordered: !current }).eq('id', id);
    loadAll();
  }

  // Chores + Attribution
  async function addChore(e: React.FormEvent) {
    e.preventDefault();
    if (!choreInput.trim()) return;
    await supabase.from('chores').insert({ title: choreInput.trim(), is_completed: false });
    setChoreInput('');
    loadAll();
  }

  async function toggleChore(id: string, current: boolean) {
    await supabase
      .from('chores')
      .update({
        is_completed: !current,
        completed_by_name: !current ? activeUser.display_name : null,
        completed_at: !current ? new Date().toISOString() : null,
      })
      .eq('id', id);
    loadAll();
  }

  // Profile Editor
  async function updateProfile(field: string, value: string) {
    await supabase.from('hub_member_state').update({ [field]: value }).eq('member_id', activeUser.member_id);
    loadAll();
  }

  // Events, Recipes, Vehicle Logs & Ledger
  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!eventInput.trim()) return;
    await supabase.from('family_events').insert({
      title: `${eventInput.trim()} (added by ${activeUser.display_name})`,
      event_start: new Date().toISOString(),
      visible_to_extended: true,
    });
    setEventInput('');
    loadAll();
  }

  async function addRecipe(e: React.FormEvent) {
    e.preventDefault();
    if (!recipeTitle.trim()) return;
    await supabase.from('recipes').insert({
      title: recipeTitle.trim(),
      ingredients: recipeIngredients.trim() || 'Saved family favorite',
      instructions: 'See notes',
      dairy_free: dairyFree,
    });
    setRecipeTitle('');
    setRecipeIngredients('');
    loadAll();
  }

  async function addVehicleLog(e: React.FormEvent) {
    e.preventDefault();
    if (!carService.trim()) return;
    await supabase.from('vehicle_logs').insert({
      vehicle_name: carName,
      service_type: carService.trim(),
      odometer: carMiles ? parseInt(carMiles, 10) : null,
    });
    setCarService('');
    setCarMiles('');
    loadAll();
  }

  async function addLedgerItem(e: React.FormEvent) {
    e.preventDefault();
    if (!billTitle.trim() || !billAmount) return;
    // Note: uses notes/title prefix for member isolation in quick mode
    await supabase.from('vehicle_logs').insert({
      vehicle_name: `LEDGER:${activeUser.member_id}:${billType}`,
      service_type: `${billTitle.trim()} — $${parseFloat(billAmount).toFixed(2)}`,
    });
    setBillTitle('');
    setBillAmount('');
    loadAll();
  }

  const householdMembers = members.filter((m) => m.role === 'household');
  const inCount = householdMembers.filter((m) => m.dinner_status === 'in').length;
  const lateCount = householdMembers.filter((m) => m.dinner_status === 'late').length;

  // Sort dinners by net vote score
  const sortedDinners = [...dinners]
    .map((d) => {
      const itemVotes = votes.filter((v) => v.option_id === d.id);
      const score = itemVotes.reduce((sum, v) => sum + v.vote, 0);
      const myVote = itemVotes.find((v) => v.member_id === activeUser.member_id)?.vote || 0;
      return { ...d, score, myVote };
    })
    .sort((a, b) => (b.is_locked ? 1 : 0) - (a.is_locked ? 1 : 0) || b.score - a.score);

  // Chore analytics
  const completedChores = chores.filter((c) => c.is_completed && c.completed_by_name);
  const choreCounts = householdMembers.map((m) => ({
    ...m,
    count: completedChores.filter((c) => c.completed_by_name === m.display_name).length,
  }));

  const realVehicleLogs = vehicles.filter((v) => !v.vehicle_name?.startsWith('LEDGER:'));
  const myPrivateLedger = vehicles.filter((v) => v.vehicle_name?.startsWith(`LEDGER:${activeUser.member_id}:`));

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      {/* TOP BAR & MEMBER SWITCHER */}
      <header className="bg-slate-900 border-b border-slate-800 p-4 sticky top-0 z-20">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h1 className="text-lg font-bold tracking-tight">MidgleyFam Hub</h1>
              <p className="text-xs text-slate-400">{activeUser.tagline || 'Household & Extended Family Sync'}</p>
            </div>
            <button
              onClick={() => setEditingProfile(!editingProfile)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 shadow"
              style={{ backgroundColor: activeUser.color_hex }}
            >
              <span>{activeUser.emoji}</span>
              <span>{activeUser.display_name}</span>
              <span className="opacity-80">✎</span>
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {members.map((m) => (
              <button
                key={m.member_id}
                onClick={() => setActiveId(m.member_id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                  activeId === m.member_id
                    ? 'border-white text-white'
                    : 'border-slate-700 text-slate-300 bg-slate-800/60'
                }`}
                style={activeId === m.member_id ? { backgroundColor: m.color_hex } : {}}
              >
                {m.emoji} {m.display_name}
              </button>
            ))}
          </div>

          {/* INLINE PROFILE CUSTOMIZER */}
          {editingProfile && (
            <div className="mt-3 p-3 bg-slate-800 rounded-xl border border-slate-700 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold">Customize {activeUser.display_name}&apos;s Profile</span>
                <button onClick={() => setEditingProfile(false)} className="text-slate-400">Close</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  defaultValue={activeUser.display_name}
                  onBlur={(e) => updateProfile('display_name', e.target.value)}
                  placeholder="Display Name"
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5"
                />
                <input
                  defaultValue={activeUser.tagline || ''}
                  onBlur={(e) => updateProfile('tagline', e.target.value)}
                  placeholder="Status tagline..."
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5"
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <span>Avatar:</span>
                {['⚡', '☕', '✨', '🏀', '🎮', '🎸', '🚗', '🐶', '🍕', '🏡'].map((em) => (
                  <button
                    key={em}
                    onClick={() => updateProfile('emoji', em)}
                    className="px-2 py-1 bg-slate-900 rounded hover:bg-slate-700"
                  >
                    {em}
                  </button>
                ))}
                <span className="ml-2">Color:</span>
                {['#2563eb', '#9333ea', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9'].map((hex) => (
                  <button
                    key={hex}
                    onClick={() => updateProfile('color_hex', hex)}
                    className="w-5 h-5 rounded-full border border-white/40"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-5">
        {/* NAVIGATION TABS */}
        <nav className="grid grid-cols-5 gap-1.5 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
          {[
            { id: 'tonight', label: 'Tonight' },
            { id: 'bath_laundry', label: 'Bath/Wash' },
            { id: 'groceries', label: 'Grocery' },
            { id: 'chores', label: 'Chores' },
            { id: 'more', label: 'Family+' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`py-2 rounded-lg text-xs font-semibold ${
                tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* TAB 1: TONIGHT (EXCEPTION DINNER + VOTING POLL) */}
        {tab === 'tonight' && (
          <div className="space-y-4">
            {/* EXCEPTION-ONLY DINNER STATUS */}
            {activeUser.role === 'household' && (
              <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex justify-between items-center mb-2">
                  <h2 className="font-bold text-base">Dinner Headcount Tonight</h2>
                  <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full font-semibold">
                    {inCount} In · {lateCount} Late
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-3">
                  Everyone is assumed <strong>In</strong>. Only tap below if you&apos;ll be late or out!
                </p>

                <div className="flex flex-wrap gap-2 mb-3">
                  {householdMembers.map((m) => (
                    <span
                      key={m.member_id}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        m.dinner_status === 'in'
                          ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                          : m.dinner_status === 'late'
                          ? 'bg-amber-950/60 border-amber-600 text-amber-300'
                          : 'bg-rose-950/60 border-rose-700 text-rose-300'
                      }`}
                    >
                      {m.emoji} {m.display_name}: {m.dinner_status.toUpperCase()}
                      {m.dinner_note ? ` (${m.dinner_note})` : ''}
                    </span>
                  ))}
                </div>

                <div className="flex gap-2 mb-2">
                  <input
                    value={dinnerNote}
                    onChange={(e) => setDinnerNote(e.target.value)}
                    placeholder="Optional note (e.g., Home at 7:15, working late)..."
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setDinnerStatus('in')}
                    className="py-2 rounded-xl text-xs font-semibold bg-emerald-700/40 border border-emerald-600 text-emerald-200"
                  >
                    ✓ I&apos;m In
                  </button>
                  <button
                    onClick={() => setDinnerStatus('late')}
                    className="py-2 rounded-xl text-xs font-semibold bg-amber-700/40 border border-amber-600 text-amber-200"
                  >
                    ⏰ Late / Plate It
                  </button>
                  <button
                    onClick={() => setDinnerStatus('out')}
                    className="py-2 rounded-xl text-xs font-semibold bg-rose-700/40 border border-rose-600 text-rose-200"
                  >
                    ✕ Out Tonight
                  </button>
                </div>
              </section>
            )}

            {/* DINNER VOTING POLL */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <h2 className="font-bold text-base mb-1">Tonight&apos;s Dinner Poll</h2>
              <p className="text-xs text-slate-400 mb-3">Vote 👍 or 👎 as {activeUser.display_name}</p>

              <form onSubmit={addDinner} className="space-y-2 mb-4">
                <div className="flex gap-2">
                  <input
                    value={dinnerInput}
                    onChange={(e) => setDinnerInput(e.target.value)}
                    placeholder="Suggest a meal..."
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                  />
                  <button className="bg-blue-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dairyFree}
                    onChange={(e) => setDairyFree(e.target.checked)}
                  />
                  <span>Dairy-Free / No-Cheese Friendly</span>
                </label>
              </form>

              <div className="space-y-2">
                {sortedDinners.map((d, idx) => (
                  <div
                    key={d.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      d.is_locked
                        ? 'bg-emerald-950/40 border-emerald-500'
                        : idx === 0 && d.score > 0
                        ? 'bg-blue-950/30 border-blue-700'
                        : 'bg-slate-800/70 border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-medium flex items-center gap-2 flex-wrap">
                        <span>{d.title}</span>
                        {d.is_locked && (
                          <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                            LOCKED IN
                          </span>
                        )}
                        {d.dairy_free && (
                          <span className="text-[10px] bg-sky-800 text-sky-200 px-2 py-0.5 rounded-full">
                            Dairy-Free
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">Score: {d.score > 0 ? `+${d.score}` : d.score}</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => castVote(d.id, 1)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                          d.myVote === 1
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        👍
                      </button>
                      <button
                        onClick={() => castVote(d.id, -1)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                          d.myVote === -1
                            ? 'bg-rose-600 border-rose-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        👎
                      </button>
                      <button
                        onClick={() => toggleLockDinner(d.id, d.is_locked)}
                        className="px-2 py-1.5 rounded-lg text-[11px] bg-slate-900 border border-slate-700 text-slate-300"
                        title="Lock in tonight's dinner"
                      >
                        {d.is_locked ? 'Unlock' : 'Lock'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: BATHROOMS & LAUNDRY TIMERS */}
        {tab === 'bath_laundry' && (
          <section className="space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-base">Showers &amp; Laundry Live Claim</h2>
              <p className="text-xs text-slate-400">
                Primary Bath (Dave &amp; Emily) · Kids&apos; Bath (Cameron, Ethan &amp; Peyton) · Shared Laundry
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  onClick={() => startTimer('primary_bath', 20, 'Primary Shower')}
                  className="p-3 rounded-xl bg-blue-950/50 border border-blue-700 text-left text-xs"
                >
                  <div className="font-bold text-blue-300">🚿 Primary Bath</div>
                  <div className="text-slate-400">Claim 20m shower</div>
                </button>
                <button
                  onClick={() => startTimer('kids_bath', 20, "Kids' Shower")}
                  className="p-3 rounded-xl bg-pink-950/50 border border-pink-700 text-left text-xs"
                >
                  <div className="font-bold text-pink-300">🚿 Kids&apos; Bath</div>
                  <div className="text-slate-400">Claim 20m shower</div>
                </button>
                <button
                  onClick={() => startTimer('laundry', 45, 'Washer / Dryer')}
                  className="p-3 rounded-xl bg-amber-950/50 border border-amber-700 text-left text-xs"
                >
                  <div className="font-bold text-amber-300">🧺 Laundry</div>
                  <div className="text-slate-400">Start 45m load</div>
                </button>
              </div>

              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-semibold text-slate-400 uppercase">Recent &amp; Active Slots</h3>
                {slots.slice(0, 6).map((s) => {
                  const active = new Date(s.end_time) > new Date();
                  return (
                    <div
                      key={s.id}
                      className={`p-3 rounded-xl text-xs flex justify-between items-center border ${
                        active ? 'bg-emerald-950/40 border-emerald-600' : 'bg-slate-800/50 border-slate-800 text-slate-400'
                      }`}
                    >
                      <span>{s.label}</span>
                      <span>
                        {active
                          ? `Until ${new Date(s.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'Done'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: COLOR-CODED GROCERY WISH LIST */}
        {tab === 'groceries' && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h2 className="font-bold text-base mb-1">Color-Coded Grocery Wish List</h2>
            <p className="text-xs text-slate-400 mb-3">Check off items once ordered to clear them</p>
            <form onSubmit={addGrocery} className="flex gap-2 mb-4">
              <input
                value={groceryInput}
                onChange={(e) => setGroceryInput(e.target.value)}
                placeholder={`Add item as ${activeUser.display_name}...`}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
              />
              <button className="bg-emerald-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
            </form>
            <div className="space-y-2">
              {groceries.filter((g) => !g.is_ordered).map((g) => {
                const author = members.find((m) => m.member_id === g.member_id) || activeUser;
                return (
                  <label
                    key={g.id}
                    onClick={() => toggleGrocery(g.id, g.is_ordered)}
                    className="flex items-center justify-between bg-slate-800/70 p-3 rounded-xl text-sm cursor-pointer border border-slate-800"
                  >
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={g.is_ordered} readOnly className="w-4 h-4" />
                      <span>{g.item_name}</span>
                    </div>
                    <span
                      className="text-[11px] px-2 py-0.5 rounded-full text-white font-semibold"
                      style={{ backgroundColor: author.color_hex }}
                    >
                      {author.display_name}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 4: CHORES & ANALYTICS */}
        {tab === 'chores' && (
          <section className="space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <h2 className="font-bold text-base mb-2">Chore Leaderboard</h2>
              <div className="grid grid-cols-5 gap-2">
                {choreCounts.map((m) => (
                  <div key={m.member_id} className="bg-slate-800/80 p-2 rounded-xl text-center">
                    <div className="text-base">{m.emoji}</div>
                    <div className="text-[11px] font-semibold truncate">{m.display_name}</div>
                    <div className="text-sm font-bold text-emerald-400">{m.count}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <h2 className="font-bold text-base mb-3">Chore Checklist</h2>
              <form onSubmit={addChore} className="flex gap-2 mb-4">
                <input
                  value={choreInput}
                  onChange={(e) => setChoreInput(e.target.value)}
                  placeholder="Add a household chore..."
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                />
                <button className="bg-purple-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
              </form>
              <div className="space-y-2">
                {chores.map((c) => (
                  <label
                    key={c.id}
                    onClick={() => toggleChore(c.id, c.is_completed)}
                    className="flex items-center justify-between bg-slate-800/70 p-3 rounded-xl text-sm cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={c.is_completed} readOnly className="w-4 h-4" />
                      <span className={c.is_completed ? 'line-through text-slate-500' : ''}>{c.title}</span>
                    </div>
                    {c.completed_by_name && (
                      <span className="text-xs text-emerald-400">✓ {c.completed_by_name}</span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: EXTENDED FAMILY EVENTS, RECIPES, VEHICLES & PRIVATE LEDGER */}
        {tab === 'more' && (
          <div className="space-y-4">
            {/* SHARED EVENTS */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <h2 className="font-bold text-base mb-1">Family &amp; Extended Events</h2>
              <p className="text-xs text-slate-400 mb-3">Visible to sisters, moms &amp; dads</p>
              <form onSubmit={addEvent} className="flex gap-2 mb-3">
                <input
                  value={eventInput}
                  onChange={(e) => setEventInput(e.target.value)}
                  placeholder="Add kids' game, dinner, or event..."
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                />
                <button className="bg-sky-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
              </form>
              <div className="space-y-2">
                {events.map((ev) => (
                  <div key={ev.id} className="bg-slate-800/70 p-2.5 rounded-xl text-xs">{ev.title}</div>
                ))}
              </div>
            </section>

            {/* RECIPE VAULT */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <h2 className="font-bold text-base mb-2">Recipe Vault</h2>
              <form onSubmit={addRecipe} className="space-y-2 mb-3">
                <input
                  value={recipeTitle}
                  onChange={(e) => setRecipeTitle(e.target.value)}
                  placeholder="Recipe name..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <input
                    value={recipeIngredients}
                    onChange={(e) => setRecipeIngredients(e.target.value)}
                    placeholder="Key ingredients / dairy-free notes..."
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <button className="bg-amber-600 px-4 py-2 rounded-xl text-xs font-semibold">Save</button>
                </div>
              </form>
              <div className="space-y-2">
                {recipes.map((r) => (
                  <div key={r.id} className="bg-slate-800/70 p-2.5 rounded-xl text-xs">
                    <div className="font-bold">{r.title}</div>
                    <div className="text-slate-400">{r.ingredients}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* VEHICLE MAINTENANCE LOG */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <h2 className="font-bold text-base mb-2">Vehicle Maintenance Log</h2>
              <form onSubmit={addVehicleLog} className="space-y-2 mb-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={carName}
                    onChange={(e) => setCarName(e.target.value)}
                    placeholder="Vehicle"
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs"
                  />
                  <input
                    value={carMiles}
                    onChange={(e) => setCarMiles(e.target.value)}
                    placeholder="Odometer miles"
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    value={carService}
                    onChange={(e) => setCarService(e.target.value)}
                    placeholder="Service (e.g., Oil change, wiper blades)..."
                    className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                  <button className="bg-slate-700 px-4 py-2 rounded-xl text-xs font-semibold">Log</button>
                </div>
              </form>
              <div className="space-y-1.5">
                {realVehicleLogs.map((v) => (
                  <div key={v.id} className="bg-slate-800/70 p-2.5 rounded-xl text-xs flex justify-between">
                    <span><strong>{v.vehicle_name}:</strong> {v.service_type}</span>
                    {v.odometer && <span className="text-slate-400">{v.odometer.toLocaleString()} mi</span>}
                  </div>
                ))}
              </div>
            </section>

            {/* PERSONAL BILLS, ALLOWANCE & MONEY REQUESTS */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <h2 className="font-bold text-base mb-1">{activeUser.display_name}&apos;s Private Bills &amp; Allowance</h2>
              <p className="text-xs text-slate-400 mb-3">Scoped to {activeUser.display_name}&apos;s profile view</p>
              <form onSubmit={addLedgerItem} className="space-y-2 mb-3">
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={billType}
                    onChange={(e) => setBillType(e.target.value as any)}
                    className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs"
                  >
                    <option value="allowance">Allowance</option>
                    <option value="money_request">Money Request</option>
                    <option value="bill">Personal Bill</option>
                  </select>
                  <input
                    value={billTitle}
                    onChange={(e) => setBillTitle(e.target.value)}
                    placeholder="Item / Note"
                    className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    placeholder="$0.00"
                    className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs"
                  />
                </div>
                <button className="w-full bg-indigo-600 py-2 rounded-xl text-xs font-semibold">Add Entry</button>
              </form>
              <div className="space-y-1.5">
                {myPrivateLedger.map((item) => (
                  <div key={item.id} className="bg-slate-800/70 p-2.5 rounded-xl text-xs flex justify-between">
                    <span>{item.service_type}</span>
                    <span className="uppercase text-[10px] text-indigo-300">
                      {item.vehicle_name.split(':')[2]?.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
