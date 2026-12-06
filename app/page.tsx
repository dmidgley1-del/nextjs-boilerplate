'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const DEFAULT_MEMBERS = [
  { id: 'dave', name: 'Dave', role: 'household', color: '#2563eb', emoji: '⚡', tagline: 'Early 6 AM shift' },
  { id: 'emily', name: 'Emily', role: 'household', color: '#9333ea', emoji: '☕', tagline: 'Chase CSR' },
  { id: 'cameron', name: 'Cameron', role: 'household', color: '#ec4899', emoji: '✨', tagline: 'Busy schedule' },
  { id: 'ethan', name: 'Ethan', role: 'household', color: '#10b981', emoji: '🏀', tagline: 'Morning routine' },
  { id: 'peyton', name: 'Peyton', role: 'household', color: '#f59e0b', emoji: '🎮', tagline: 'Gaming — knock first' },
  { id: 'extended', name: 'Extended Family', role: 'extended', color: '#0ea5e9', emoji: '🏡', tagline: 'Events & Dinner Invites' },
];

export default function FamilyHub() {
  const [activeUser, setActiveUser] = useState(DEFAULT_MEMBERS[0]);
  const [tab, setTab] = useState<'tonight' | 'groceries' | 'chores' | 'events'>('tonight');
  const [groceries, setGroceries] = useState<any[]>([]);
  const [chores, setChores] = useState<any[]>([]);
  const [dinners, setDinners] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [inputText, setInputText] = useState('');
  const [statusMsg, setStatusMsg] = useState('Connected to MidgleyFam Supabase');

  async function loadAll() {
    const [gRes, cRes, dRes, eRes] = await Promise.all([
      supabase.from('grocery_items').select('*').order('created_at', { ascending: false }),
      supabase.from('chores').select('*').order('id', { ascending: true }),
      supabase.from('dinner_options').select('*').order('created_at', { ascending: false }),
      supabase.from('family_events').select('*').order('event_start', { ascending: true }),
    ]);
    if (gRes.data) setGroceries(gRes.data);
    if (cRes.data) setChores(cRes.data);
    if (dRes.data) setDinners(dRes.data);
    if (eRes.data) setEvents(eRes.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function addGrocery(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim()) return;
    const { error } = await supabase.from('grocery_items').insert({
      item_name: `${inputText.trim()} (${activeUser.name})`,
      is_ordered: false,
    });
    if (error) setStatusMsg(error.message);
    setInputText('');
    loadAll();
  }

  async function toggleGrocery(id: string, current: boolean) {
    await supabase.from('grocery_items').update({ is_ordered: !current }).eq('id', id);
    loadAll();
  }

  async function addDinner(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim()) return;
    await supabase.from('dinner_options').insert({
      title: `${inputText.trim()} — suggested by ${activeUser.name}`,
    });
    setInputText('');
    loadAll();
  }

  async function addChore(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim()) return;
    await supabase.from('chores').insert({ title: inputText.trim(), is_completed: false });
    setInputText('');
    loadAll();
  }

  async function toggleChore(id: string, current: boolean) {
    await supabase
      .from('chores')
      .update({ is_completed: !current, completed_at: !current ? new Date().toISOString() : null })
      .eq('id', id);
    loadAll();
  }

  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim()) return;
    await supabase.from('family_events').insert({
      title: `${inputText.trim()} (by ${activeUser.name})`,
      event_start: new Date().toISOString(),
      visible_to_extended: true,
    });
    setInputText('');
    loadAll();
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      <header className="bg-slate-900 border-b border-slate-800 p-4 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h1 className="text-lg font-bold tracking-tight">MidgleyFam Hub</h1>
              <p className="text-xs text-emerald-400">{statusMsg}</p>
            </div>
            <span
              className="px-3 py-1 rounded-full text-xs font-semibold text-white"
              style={{ backgroundColor: activeUser.color }}
            >
              {activeUser.emoji} {activeUser.name}
            </span>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {DEFAULT_MEMBERS.map((m) => (
              <button
                key={m.id}
                onClick={() => setActiveUser(m)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                  activeUser.id === m.id
                    ? 'border-white text-white'
                    : 'border-slate-700 text-slate-300 bg-slate-800/60'
                }`}
                style={activeUser.id === m.id ? { backgroundColor: m.color } : {}}
              >
                {m.emoji} {m.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-6">
        <nav className="grid grid-cols-4 gap-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
          {(['tonight', 'groceries', 'chores', 'events'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`py-2 rounded-lg text-xs font-semibold capitalize ${
                tab === t ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </nav>

        {tab === 'tonight' && (
          <section className="space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <h2 className="font-bold text-base mb-1">Tonight&apos;s Dinner Poll</h2>
              <p className="text-xs text-slate-400 mb-3">Suggest a meal for the household</p>
              <form onSubmit={addDinner} className="flex gap-2 mb-4">
                <input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Suggest dinner (e.g., Tacos, Pizza Cottage)..."
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
                />
                <button className="bg-blue-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
              </form>
              <div className="space-y-2">
                {dinners.length === 0 && <p className="text-xs text-slate-500">No dinner ideas yet tonight.</p>}
                {dinners.map((d) => (
                  <div key={d.id} className="bg-slate-800/70 p-3 rounded-xl text-sm flex justify-between">
                    <span>{d.title}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {tab === 'groceries' && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h2 className="font-bold text-base mb-1">Grocery Wish List</h2>
            <p className="text-xs text-slate-400 mb-3">Posting as {activeUser.name}</p>
            <form onSubmit={addGrocery} className="flex gap-2 mb-4">
              <input
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Add item to grocery order..."
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
              />
              <button className="bg-emerald-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
            </form>
            <div className="space-y-2">
              {groceries.filter((g) => !g.is_ordered).map((g) => (
                <label
                  key={g.id}
                  onClick={() => toggleGrocery(g.id, g.is_ordered)}
                  className="flex items-center gap-3 bg-slate-800/70 p-3 rounded-xl text-sm cursor-pointer"
                >
                  <input type="checkbox" checked={g.is_ordered} readOnly className="w-4 h-4" />
                  <span>{g.item_name}</span>
                </label>
              ))}
            </div>
          </section>
        )}

        {tab === 'chores' && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h2 className="font-bold text-base mb-3">Household Chores</h2>
            <form onSubmit={addChore} className="flex gap-2 mb-4">
              <input
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Add a chore..."
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
              />
              <button className="bg-purple-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
            </form>
            <div className="space-y-2">
              {chores.map((c) => (
                <label
                  key={c.id}
                  onClick={() => toggleChore(c.id, c.is_completed)}
                  className="flex items-center gap-3 bg-slate-800/70 p-3 rounded-xl text-sm cursor-pointer"
                >
                  <input type="checkbox" checked={c.is_completed} readOnly className="w-4 h-4" />
                  <span className={c.is_completed ? 'line-through text-slate-500' : ''}>{c.title}</span>
                </label>
              ))}
            </div>
          </section>
        )}

        {tab === 'events' && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h2 className="font-bold text-base mb-1">Family &amp; Extended Events</h2>
            <p className="text-xs text-slate-400 mb-3">Shared with extended family</p>
            <form onSubmit={addEvent} className="flex gap-2 mb-4">
              <input
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Add game, dinner, or family event..."
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm"
              />
              <button className="bg-sky-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
            </form>
            <div className="space-y-2">
              {events.map((ev) => (
                <div key={ev.id} className="bg-slate-800/70 p-3 rounded-xl text-sm">
                  {ev.title}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
