'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toLocalYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseLocalDateTime(ymd: string, hm: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  const [hr, min] = hm.split(':').map(Number);
  return new Date(y, m - 1, d, hr, min, 0, 0);
}

function formatHM(hm: string) {
  const [hr, min] = hm.split(':').map(Number);
  const d = new Date(2026, 0, 1, hr, min);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export default function FamilyHub() {
  const [session, setSession] = useState<any>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [signupRole, setSignupRole] = useState<'household' | 'extended'>('household');
  const [isMechanic, setIsMechanic] = useState(false);
  const [authError, setAuthError] = useState('');

  const [myProfile, setMyProfile] = useState<any>(null);
  const [allProfiles, setAllProfiles] = useState<any[]>([]);
  const [tab, setTab] = useState<'tonight' | 'schedule' | 'groceries' | 'chores' | 'garage' | 'more'>('tonight');
  const [editingProfile, setEditingProfile] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);

  // Data collections
  const [dinners, setDinners] = useState<any[]>([]);
  const [votes, setVotes] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [swaps, setSwaps] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [exceptions, setExceptions] = useState<any[]>([]);
  const [groceries, setGroceries] = useState<any[]>([]);
  const [chores, setChores] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);

  // Tonight inputs
  const [dinnerInput, setDinnerInput] = useState('');
  const [dinnerNote, setDinnerNote] = useState('');

  // Schedule & Clash inputs
  const [slotType, setSlotType] = useState<'primary_bath' | 'kids_bath' | 'laundry'>('kids_bath');
  const [slotDate, setSlotDate] = useState(() => toLocalYMD(new Date()));
  const [slotTime, setSlotTime] = useState('07:00');
  const [slotMins, setSlotMins] = useState(20);
  const [clashInfo, setClashInfo] = useState<{
    conflictSlot: any;
    desiredStart: Date;
    desiredEnd: Date;
    altBefore: Date;
    altAfter: Date;
  } | null>(null);
  const [swapNote, setSwapNote] = useState('');

  // Recurring Work / School Shift inputs
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [shiftTitle, setShiftTitle] = useState('');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [shiftDate, setShiftDate] = useState(() => toLocalYMD(new Date()));
  const [isRecurring, setIsRecurring] = useState(true);
  const [shiftStart, setShiftStart] = useState('07:00');
  const [shiftEnd, setShiftEnd] = useState('16:00');
  const [autoShowerBeforeShift, setAutoShowerBeforeShift] = useState(false);
  const [autoBathRoom, setAutoBathRoom] = useState<'primary_bath' | 'kids_bath'>('primary_bath');

  // Holiday / Vacation / Personal PTO inputs
  const [excTitle, setExcTitle] = useState('');
  const [excStartDate, setExcStartDate] = useState(() => toLocalYMD(new Date()));
  const [excEndDate, setExcEndDate] = useState(() => toLocalYMD(new Date()));
  const [excForAll, setExcForAll] = useState(true);

  // Groceries, Chores, Garage, More inputs
  const [groceryInput, setGroceryInput] = useState('');
  const [choreInput, setChoreInput] = useState('');
  const [eventInput, setEventInput] = useState('');
  const [recipeTitle, setRecipeTitle] = useState('');
  const [recipeIngredients, setRecipeIngredients] = useState('');
  const [carName, setCarName] = useState('');
  const [carOdometer, setCarOdometer] = useState('');
  const [carServiceType, setCarServiceType] = useState('Oil Change');
  const [carDueOdometer, setCarDueOdometer] = useState('');
  const [carDueDate, setCarDueDate] = useState('');
  const [billType, setBillType] = useState<'allowance' | 'money_request' | 'bill'>('allowance');
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoadingAuth(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function sendPush(targetUserIds: string[], title: string, body: string) {
    if (!targetUserIds.length) return;
    await fetch('/api/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserIds, title, body }),
    }).catch(() => {});
  }

  async function loadAll(userId: string) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [pRes, dRes, vRes, sRes, swRes, shRes, exRes, gRes, cRes, eRes, rRes, vehRes, lRes] = await Promise.all([
      supabase.from('app_profiles').select('*').order('display_name'),
      supabase.from('dinner_options').select('*').gte('created_at', startOfToday.toISOString()).order('created_at', { ascending: false }),
      supabase.from('app_votes').select('*'),
      supabase.from('resource_slots').select('*').order('start_time', { ascending: true }),
      supabase.from('slot_swaps').select('*').eq('status', 'pending'),
      supabase.from('member_shifts').select('*').order('start_time', { ascending: true }),
      supabase.from('schedule_exceptions').select('*').order('start_date', { ascending: true }),
      supabase.from('grocery_items').select('*').order('created_at', { ascending: false }),
      supabase.from('chores').select('*').order('id', { ascending: true }),
      supabase.from('family_events').select('*').order('event_start', { ascending: true }),
      supabase.from('recipes').select('*').order('id', { ascending: false }),
      supabase.from('family_vehicles').select('*').order('updated_at', { ascending: false }),
      supabase.from('private_ledger').select('*').eq('owner_id', userId).order('created_at', { ascending: false }),
    ]);

    if (pRes.data) {
      setAllProfiles(pRes.data);
      const mine = pRes.data.find((p) => p.id === userId);
      setMyProfile(mine || null);
      if (mine?.push_subscription) setPushEnabled(true);
    }
    if (dRes.data) setDinners(dRes.data);
    if (vRes.data) setVotes(vRes.data);
    if (sRes.data) setSlots(sRes.data);
    if (swRes.data) setSwaps(swRes.data);
    if (shRes.data) setShifts(shRes.data);
    if (exRes.data) setExceptions(exRes.data);
    if (gRes.data) setGroceries(gRes.data);
    if (cRes.data) setChores(cRes.data);
    if (eRes.data) setEvents(eRes.data);
    if (rRes.data) setRecipes(rRes.data);
    if (vehRes.data) setVehicles(vehRes.data);
    if (lRes.data) setLedger(lRes.data);
  }

  useEffect(() => {
    if (session?.user?.id) loadAll(session.user.id);
  }, [session]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    if (authMode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setAuthError(error.message);
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setAuthError(error.message);
        return;
      }
      if (data.user) {
        await supabase.from('app_profiles').insert({
          id: data.user.id,
          email,
          display_name: signupName.trim() || email.split('@')[0],
          role: signupRole,
          is_mechanic: isMechanic,
          color_hex: isMechanic ? '#2563eb' : '#10b981',
          emoji: isMechanic ? '⚡' : '🏡',
        });
        loadAll(data.user.id);
      }
    }
  }

  async function enablePushNotifications() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      alert('On iPhone, tap Share -> Add to Home Screen first, then open the app from your Home Screen icon to enable alerts.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return;

    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
    });

    await supabase.from('app_profiles').update({ push_subscription: sub.toJSON() }).eq('id', myProfile.id);
    setPushEnabled(true);
    alert('Lock-screen notifications enabled!');
  }

  // Dinner Status & Poll
  async function setDinnerStatus(status: 'in' | 'late' | 'out') {
    await supabase
      .from('app_profiles')
      .update({ dinner_status: status, dinner_note: status === 'in' ? '' : dinnerNote })
      .eq('id', myProfile.id);
    setDinnerNote('');
    loadAll(myProfile.id);
  }

  async function addDinner(e: React.FormEvent) {
    e.preventDefault();
    if (!dinnerInput.trim()) return;
    await supabase.from('dinner_options').insert({
      title: dinnerInput.trim(),
      owner_id: myProfile.id,
      owner_name: myProfile.display_name,
    });
    setDinnerInput('');
    loadAll(myProfile.id);
  }

  async function deleteDinner(id: string) {
    await supabase.from('dinner_options').delete().eq('id', id).eq('owner_id', myProfile.id);
    loadAll(myProfile.id);
  }

  async function castVote(optionId: string, voteVal: 1 | -1) {
    const existing = votes.find((v) => v.option_id === optionId && v.user_id === myProfile.id);
    if (existing && existing.vote === voteVal) {
      await supabase.from('app_votes').delete().eq('option_id', optionId).eq('user_id', myProfile.id);
    } else {
      await supabase.from('app_votes').upsert({ option_id: optionId, user_id: myProfile.id, vote: voteVal });
    }
    loadAll(myProfile.id);
  }

  async function toggleLockDinner(option: any) {
    const nextLocked = !option.is_locked;
    await supabase.from('dinner_options').update({ is_locked: nextLocked }).eq('id', option.id);
    if (nextLocked) {
      const others = allProfiles.filter((p) => p.id !== myProfile.id).map((p) => p.id);
      sendPush(others, "Tonight's Dinner Locked In!", `${myProfile.display_name} locked in: ${option.title}`);
    }
    loadAll(myProfile.id);
  }

  // Advance Bath/Laundry Booking + Clash Detection
  async function bookSlot(e?: React.FormEvent, overrideStart?: Date, overrideMins?: number) {
    if (e) e.preventDefault();
    const mins = overrideMins || slotMins;
    const start = overrideStart || parseLocalDateTime(slotDate, slotTime);
    const end = new Date(start.getTime() + mins * 60000);

    const conflict = slots.find(
      (s) =>
        s.resource_type === slotType &&
        new Date(s.start_time) < end &&
        new Date(s.end_time) > start
    );

    if (conflict) {
      const cStart = new Date(conflict.start_time);
      const cEnd = new Date(conflict.end_time);
      setClashInfo({
        conflictSlot: conflict,
        desiredStart: start,
        desiredEnd: end,
        altBefore: new Date(cStart.getTime() - mins * 60000),
        altAfter: cEnd,
      });
      return;
    }

    setClashInfo(null);
    const roomLabel =
      slotType === 'primary_bath' ? 'Primary Bath' : slotType === 'kids_bath' ? "Kids' Bath" : 'Laundry';
    await supabase.from('resource_slots').insert({
      resource_type: slotType,
      owner_id: myProfile.id,
      owner_name: myProfile.display_name,
      label: `${myProfile.display_name} — ${roomLabel} (${mins}m)`,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      is_live_timer: false,
    });
    loadAll(myProfile.id);
  }

  async function deleteSlot(id: string) {
    await supabase.from('resource_slots').delete().eq('id', id).eq('owner_id', myProfile.id);
    loadAll(myProfile.id);
  }

  async function sendSwapRequest() {
    if (!clashInfo) return;
    await supabase.from('slot_swaps').insert({
      slot_id: clashInfo.conflictSlot.id,
      requester_id: myProfile.id,
      requester_name: myProfile.display_name,
      target_user_id: clashInfo.conflictSlot.owner_id,
      proposed_start: clashInfo.desiredStart.toISOString(),
      proposed_end: clashInfo.desiredEnd.toISOString(),
      note: swapNote.trim(),
    });
    sendPush(
      [clashInfo.conflictSlot.owner_id],
      'Shower / Laundry Swap Request',
      `${myProfile.display_name} asked to swap your ${clashInfo.conflictSlot.label} slot${swapNote ? `: "${swapNote}"` : ''}`
    );
    setSwapNote('');
    setClashInfo(null);
    loadAll(myProfile.id);
  }

  async function respondSwap(swap: any, accept: boolean) {
    await supabase.from('slot_swaps').update({ status: accept ? 'accepted' : 'declined' }).eq('id', swap.id);
    if (accept) {
      const original = slots.find((s) => s.id === swap.slot_id);
      if (original) {
        const dur = new Date(original.end_time).getTime() - new Date(original.start_time).getTime();
        const newEndForMe = new Date(new Date(swap.proposed_end).getTime() + dur);
        await supabase
          .from('resource_slots')
          .update({ start_time: swap.proposed_end, end_time: newEndForMe.toISOString() })
          .eq('id', original.id);
        await supabase.from('resource_slots').insert({
          resource_type: original.resource_type,
          owner_id: swap.requester_id,
          owner_name: swap.requester_name,
          label: `${swap.requester_name} (Swapped)`,
          start_time: swap.proposed_start,
          end_time: swap.proposed_end,
        });
      }
    }
    sendPush(
      [swap.requester_id],
      `Swap ${accept ? 'Accepted' : 'Declined'}`,
      `${myProfile.display_name} ${accept ? 'accepted' : 'declined'} your schedule swap request.`
    );
    loadAll(myProfile.id);
  }

  function nudgeLaundry(slot: any) {
    sendPush(
      [slot.owner_id],
      'Laundry Reminder 🧺',
      `${myProfile.display_name} sent a friendly nudge: your laundry cycle is done!`
    );
    alert(`Sent a lock-screen nudge to ${slot.owner_name}!`);
  }

  // Multi-Day & Recurring Work/School Shifts
  function toggleDayOfWeek(dayIdx: number) {
    setSelectedDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  }

  async function saveShift(e: React.FormEvent) {
    e.preventDefault();
    if (!shiftTitle.trim()) return;
    const baseYMD = isRecurring ? toLocalYMD(new Date()) : shiftDate;
    const sStart = parseLocalDateTime(baseYMD, shiftStart);
    const sEnd = parseLocalDateTime(baseYMD, shiftEnd);

    const payload = {
      owner_id: myProfile.id,
      owner_name: myProfile.display_name,
      color_hex: myProfile.color_hex,
      title: shiftTitle.trim(),
      start_time: sStart.toISOString(),
      end_time: sEnd.toISOString(),
      days_of_week: isRecurring ? selectedDays : [],
      is_recurring: isRecurring,
      auto_shower_room: autoShowerBeforeShift ? autoBathRoom : null,
    };

    if (editingShiftId) {
      await supabase.from('member_shifts').update(payload).eq('id', editingShiftId).eq('owner_id', myProfile.id);
      setEditingShiftId(null);
    } else {
      await supabase.from('member_shifts').insert(payload);
    }

    // If single-date shift with auto-shower, also create the concrete slot
    if (!isRecurring && autoShowerBeforeShift) {
      const shStart = new Date(sStart.getTime() - 35 * 60000);
      const shEnd = new Date(sStart.getTime() - 15 * 60000);
      await supabase.from('resource_slots').insert({
        resource_type: autoBathRoom,
        owner_id: myProfile.id,
        owner_name: myProfile.display_name,
        label: `${myProfile.display_name} — Pre-Shift Shower`,
        start_time: shStart.toISOString(),
        end_time: shEnd.toISOString(),
      });
    }

    setShiftTitle('');
    loadAll(myProfile.id);
  }

  function startEditShift(sh: any) {
    setEditingShiftId(sh.id);
    setShiftTitle(sh.title);
    setIsRecurring(Boolean(sh.is_recurring));
    if (sh.days_of_week?.length) setSelectedDays(sh.days_of_week);
    const st = new Date(sh.start_time);
    const en = new Date(sh.end_time);
    setShiftDate(toLocalYMD(st));
    setShiftStart(`${String(st.getHours()).padStart(2, '0')}:${String(st.getMinutes()).padStart(2, '0')}`);
    setShiftEnd(`${String(en.getHours()).padStart(2, '0')}:${String(en.getMinutes()).padStart(2, '0')}`);
    setAutoShowerBeforeShift(Boolean(sh.auto_shower_room));
    if (sh.auto_shower_room) setAutoBathRoom(sh.auto_shower_room);
  }

  async function deleteShift(id: string) {
    await supabase.from('member_shifts').delete().eq('id', id).eq('owner_id', myProfile.id);
    loadAll(myProfile.id);
  }

  // Holidays, Vacations & Personal PTO
  async function addException(e: React.FormEvent) {
    e.preventDefault();
    if (!excTitle.trim()) return;
    await supabase.from('schedule_exceptions').insert({
      owner_id: myProfile.id,
      owner_name: myProfile.display_name,
      title: excTitle.trim(),
      start_date: excStartDate,
      end_date: excEndDate || excStartDate,
      applies_to_all: excForAll,
    });
    setExcTitle('');
    loadAll(myProfile.id);
  }

  async function deleteException(id: string) {
    await supabase.from('schedule_exceptions').delete().eq('id', id);
    loadAll(myProfile.id);
  }

  // Groceries & Chores
  async function addGrocery(e: React.FormEvent) {
    e.preventDefault();
    if (!groceryInput.trim()) return;
    await supabase.from('grocery_items').insert({
      item_name: groceryInput.trim(),
      owner_id: myProfile.id,
      owner_name: myProfile.display_name,
      color_hex: myProfile.color_hex,
      is_ordered: false,
    });
    setGroceryInput('');
    loadAll(myProfile.id);
  }

  async function toggleGrocery(id: string, current: boolean) {
    await supabase.from('grocery_items').update({ is_ordered: !current }).eq('id', id);
    loadAll(myProfile.id);
  }

  async function addChore(e: React.FormEvent) {
    e.preventDefault();
    if (!choreInput.trim()) return;
    await supabase.from('chores').insert({ title: choreInput.trim(), is_completed: false });
    setChoreInput('');
    loadAll(myProfile.id);
  }

  async function toggleChore(id: string, current: boolean) {
    await supabase
      .from('chores')
      .update({
        is_completed: !current,
        completed_by_name: !current ? myProfile.display_name : null,
        completed_at: !current ? new Date().toISOString() : null,
      })
      .eq('id', id);
    loadAll(myProfile.id);
  }

  // Garage
  async function addVehicle(e: React.FormEvent) {
    e.preventDefault();
    if (!carName.trim()) return;
    const odo = parseInt(carOdometer || '0', 10);
    const dueOdo = carDueOdometer ? parseInt(carDueOdometer, 10) : null;
    await supabase.from('family_vehicles').insert({
      owner_id: myProfile.id,
      owner_name: myProfile.display_name,
      vehicle_name: carName.trim(),
      current_odometer: odo,
      next_service_type: carServiceType.trim() || 'Oil Change',
      due_odometer: dueOdo,
      due_date: carDueDate || null,
    });

    const milesLeft = dueOdo ? dueOdo - odo : 9999;
    const daysLeft = carDueDate ? (new Date(carDueDate).getTime() - Date.now()) / 86400000 : 9999;
    if (milesLeft <= 500 || daysLeft <= 14) {
      const mechanics = allProfiles.filter((p) => p.is_mechanic).map((p) => p.id);
      const targets = Array.from(new Set([myProfile.id, ...mechanics]));
      sendPush(
        targets,
        `Vehicle Service Due: ${carName.trim()}`,
        `${myProfile.display_name}'s ${carName.trim()} is due for ${carServiceType} soon.`
      );
    }

    setCarName('');
    setCarOdometer('');
    setCarDueOdometer('');
    setCarDueDate('');
    loadAll(myProfile.id);
  }

  async function updateVehicleOdometer(veh: any, newOdoStr: string) {
    const newOdo = parseInt(newOdoStr, 10);
    if (isNaN(newOdo)) return;
    await supabase
      .from('family_vehicles')
      .update({ current_odometer: newOdo, updated_at: new Date().toISOString() })
      .eq('id', veh.id);

    if (veh.due_odometer && veh.due_odometer - newOdo <= 500) {
      const mechanics = allProfiles.filter((p) => p.is_mechanic).map((p) => p.id);
      const targets = Array.from(new Set([veh.owner_id, ...mechanics]));
      sendPush(
        targets,
        `Service Due Soon: ${veh.vehicle_name}`,
        `${veh.owner_name}'s ${veh.vehicle_name} hit ${newOdo.toLocaleString()} mi (${veh.next_service_type} due at ${veh.due_odometer.toLocaleString()} mi).`
      );
    }
    loadAll(myProfile.id);
  }

  async function flagVehicleIssue(veh: any) {
    const note = prompt(`What needs attention on ${veh.vehicle_name}?`);
    if (!note) return;
    await supabase
      .from('family_vehicles')
      .update({ needs_attention: true, attention_note: note, updated_at: new Date().toISOString() })
      .eq('id', veh.id);
    const mechanics = allProfiles.filter((p) => p.is_mechanic).map((p) => p.id);
    const targets = Array.from(new Set([veh.owner_id, ...mechanics]));
    sendPush(targets, `Vehicle Alert: ${veh.vehicle_name}`, `${veh.owner_name} flagged: ${note}`);
    loadAll(myProfile.id);
  }

  async function clearVehicleIssue(veh: any) {
    await supabase
      .from('family_vehicles')
      .update({ needs_attention: false, attention_note: '', updated_at: new Date().toISOString() })
      .eq('id', veh.id);
    sendPush([veh.owner_id], `Service Completed: ${veh.vehicle_name}`, `${myProfile.display_name} cleared the service alert.`);
    loadAll(myProfile.id);
  }

  // Events, Recipes & Private Ledger
  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!eventInput.trim()) return;
    await supabase.from('family_events').insert({
      title: `${eventInput.trim()} (${myProfile.display_name})`,
      event_start: new Date().toISOString(),
      visible_to_extended: true,
    });
    setEventInput('');
    loadAll(myProfile.id);
  }

  async function addRecipe(e: React.FormEvent) {
    e.preventDefault();
    if (!recipeTitle.trim()) return;
    await supabase.from('recipes').insert({
      title: recipeTitle.trim(),
      ingredients: recipeIngredients.trim() || 'Family favorite',
      instructions: 'Saved in vault',
    });
    setRecipeTitle('');
    setRecipeIngredients('');
    loadAll(myProfile.id);
  }

  async function addLedger(e: React.FormEvent) {
    e.preventDefault();
    if (!billTitle.trim() || !billAmount) return;
    await supabase.from('private_ledger').insert({
      owner_id: myProfile.id,
      entry_type: billType,
      title: billTitle.trim(),
      amount: parseFloat(billAmount),
    });
    setBillTitle('');
    setBillAmount('');
    loadAll(myProfile.id);
  }

  if (loadingAuth) {
    return <main className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">Loading MidgleyFam Hub...</main>;
  }

  if (!session || !myProfile) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div>
            <h1 className="text-xl font-bold">MidgleyFam Hub</h1>
            <p className="text-xs text-slate-400">Sign in once on your phone so your profile, votes, and garage stay locked to you.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 bg-slate-800 p-1 rounded-xl text-xs font-semibold">
            <button onClick={() => setAuthMode('login')} className={`py-2 rounded-lg ${authMode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>Sign In</button>
            <button onClick={() => setAuthMode('signup')} className={`py-2 rounded-lg ${authMode === 'signup' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}>First-Time Setup</button>
          </div>
          <form onSubmit={handleAuth} className="space-y-3">
            {authMode === 'signup' && (
              <>
                <input required value={signupName} onChange={(e) => setSignupName(e.target.value)} placeholder="Your First Name" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                <select value={signupRole} onChange={(e) => setSignupRole(e.target.value as any)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm">
                  <option value="household">Household Member (Full Access)</option>
                  <option value="extended">Extended Family (Events &amp; Dinners)</option>
                </select>
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input type="checkbox" checked={isMechanic} onChange={(e) => setIsMechanic(e.target.checked)} />
                  <span>Receive all family vehicle maintenance alerts (Dave / Admin)</span>
                </label>
              </>
            )}
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
            <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 characters)" className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
            {authError && <p className="text-xs text-rose-400">{authError}</p>}
            <button className="w-full bg-blue-600 py-2.5 rounded-xl text-sm font-bold">{authMode === 'login' ? 'Sign In' : 'Create My Account'}</button>
          </form>
        </div>
      </main>
    );
  }

  const householdMembers = allProfiles.filter((m) => m.role === 'household');
  const inCount = householdMembers.filter((m) => m.dinner_status === 'in').length;
  const lateCount = householdMembers.filter((m) => m.dinner_status === 'late').length;

  const sortedDinners = [...dinners]
    .map((d) => {
      const itemVotes = votes.filter((v) => v.option_id === d.id);
      const score = itemVotes.reduce((sum, v) => sum + v.vote, 0);
      const myVote = itemVotes.find((v) => v.user_id === myProfile.id)?.vote || 0;
      return { ...d, score, myVote };
    })
    .sort((a, b) => (b.is_locked ? 1 : 0) - (a.is_locked ? 1 : 0) || b.score - a.score);

  const incomingSwaps = swaps.filter((s) => s.target_user_id === myProfile.id);

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });

  const visibleVehicles = myProfile.is_mechanic ? vehicles : vehicles.filter((v) => v.owner_id === myProfile.id);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <header className="bg-slate-900 border-b border-slate-800 p-4 sticky top-0 z-20">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold tracking-tight">MidgleyFam Hub</h1>
            <p className="text-xs text-slate-400">{myProfile.tagline || `Signed in as ${myProfile.display_name}`}</p>
          </div>
          <div className="flex items-center gap-2">
            {!pushEnabled && (
              <button onClick={enablePushNotifications} className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-amber-600 text-white">
                🔔 Enable Alerts
              </button>
            )}
            <button
              onClick={() => setEditingProfile(!editingProfile)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold text-white flex items-center gap-1.5"
              style={{ backgroundColor: myProfile.color_hex }}
            >
              <span>{myProfile.emoji}</span>
              <span>{myProfile.display_name}</span>
              <span>✎</span>
            </button>
          </div>
        </div>

        {editingProfile && (
          <div className="max-w-2xl mx-auto mt-3 p-3 bg-slate-800 rounded-xl border border-slate-700 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-bold">My Profile Settings</span>
              <div className="flex gap-3">
                <button onClick={() => supabase.auth.signOut()} className="text-rose-400">Sign Out</button>
                <button onClick={() => setEditingProfile(false)} className="text-slate-400">Close</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                defaultValue={myProfile.display_name}
                onBlur={async (e) => {
                  await supabase.from('app_profiles').update({ display_name: e.target.value }).eq('id', myProfile.id);
                  loadAll(myProfile.id);
                }}
                placeholder="Display Name"
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5"
              />
              <input
                defaultValue={myProfile.tagline || ''}
                onBlur={async (e) => {
                  await supabase.from('app_profiles').update({ tagline: e.target.value }).eq('id', myProfile.id);
                  loadAll(myProfile.id);
                }}
                placeholder="Tagline..."
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span>Icon:</span>
              {['⚡', '☕', '✨', '🏀', '🎮', '🎸', '🚗', '🐶', '🍕', '🏡'].map((em) => (
                <button key={em} onClick={async () => { await supabase.from('app_profiles').update({ emoji: em }).eq('id', myProfile.id); loadAll(myProfile.id); }} className="px-2 py-1 bg-slate-900 rounded">{em}</button>
              ))}
              <span>Color:</span>
              {['#2563eb', '#9333ea', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9'].map((hex) => (
                <button key={hex} onClick={async () => { await supabase.from('app_profiles').update({ color_hex: hex }).eq('id', myProfile.id); loadAll(myProfile.id); }} className="w-5 h-5 rounded-full border border-white/40" style={{ backgroundColor: hex }} />
              ))}
            </div>
          </div>
        )}
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-5">
        <nav className="grid grid-cols-6 gap-1 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
          {[
            { id: 'tonight', label: 'Tonight' },
            { id: 'schedule', label: 'Week' },
            { id: 'groceries', label: 'Grocery' },
            { id: 'chores', label: 'Chores' },
            { id: 'garage', label: 'Garage' },
            { id: 'more', label: 'More' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`py-2 rounded-lg text-[11px] font-semibold ${
                tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* TAB 1: TONIGHT */}
        {tab === 'tonight' && (
          <div className="space-y-4">
            {myProfile.role === 'household' && (
              <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="flex justify-between items-center mb-2">
                  <h2 className="font-bold text-base">Dinner Headcount Tonight</h2>
                  <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full font-semibold">
                    {inCount} In · {lateCount} Late
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-3">Assumed <strong>In</strong> unless you mark Late or Out.</p>
                <div className="flex flex-wrap gap-2 mb-3">
                  {householdMembers.map((m) => (
                    <span
                      key={m.id}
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
                <input value={dinnerNote} onChange={(e) => setDinnerNote(e.target.value)} placeholder="Optional note (e.g., Home at 7:15)..." className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs mb-2" />
                <div className="grid grid-cols-3 gap-2">
                  <button onClick={() => setDinnerStatus('in')} className="py-2 rounded-xl text-xs font-semibold bg-emerald-700/40 border border-emerald-600 text-emerald-200">✓ I&apos;m In</button>
                  <button onClick={() => setDinnerStatus('late')} className="py-2 rounded-xl text-xs font-semibold bg-amber-700/40 border border-amber-600 text-amber-200">⏰ Late</button>
                  <button onClick={() => setDinnerStatus('out')} className="py-2 rounded-xl text-xs font-semibold bg-rose-700/40 border border-rose-600 text-rose-200">✕ Out</button>
                </div>
              </section>
            )}

            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <div className="flex justify-between items-center mb-1">
                <h2 className="font-bold text-base">Tonight&apos;s Dinner Poll</h2>
                <span className="text-[11px] text-slate-400">Resets automatically at midnight</span>
              </div>
              <p className="text-xs text-slate-400 mb-3">Suggest a meal or vote 👍 / 👎</p>

              <form onSubmit={addDinner} className="flex gap-2 mb-4">
                <input value={dinnerInput} onChange={(e) => setDinnerInput(e.target.value)} placeholder="Suggest a meal..." className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                <button className="bg-blue-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
              </form>

              <div className="space-y-2">
                {sortedDinners.length === 0 && <p className="text-xs text-slate-500">No suggestions yet today.</p>}
                {sortedDinners.map((d) => (
                  <div key={d.id} className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${d.is_locked ? 'bg-emerald-950/40 border-emerald-500' : 'bg-slate-800/70 border-slate-700'}`}>
                    <div>
                      <div className="text-sm font-medium flex items-center gap-2">
                        <span>{d.title}</span>
                        {d.is_locked && <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full">LOCKED IN</span>}
                      </div>
                      <p className="text-xs text-slate-400">by {d.owner_name} · Score: {d.score > 0 ? `+${d.score}` : d.score}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => castVote(d.id, 1)} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${d.myVote === 1 ? 'bg-emerald-600 border-emerald-400' : 'bg-slate-900 border-slate-700'}`}>👍</button>
                      <button onClick={() => castVote(d.id, -1)} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${d.myVote === -1 ? 'bg-rose-600 border-rose-400' : 'bg-slate-900 border-slate-700'}`}>👎</button>
                      <button onClick={() => toggleLockDinner(d)} className="px-2 py-1.5 rounded-lg text-[11px] bg-slate-900 border border-slate-700">{d.is_locked ? 'Unlock' : 'Lock'}</button>
                      {d.owner_id === myProfile.id && (
                        <button onClick={() => deleteDinner(d.id)} className="px-2 py-1.5 rounded-lg text-xs bg-rose-950 border border-rose-700 text-rose-300">✕</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: WEEK VIEW, RECURRING SHIFTS, HOLIDAYS/VACATIONS & BATH/LAUNDRY */}
        {tab === 'schedule' && (
          <div className="space-y-4">
            {incomingSwaps.length > 0 && (
              <section className="bg-amber-950/50 border border-amber-500 rounded-2xl p-4 space-y-2">
                <h2 className="font-bold text-sm text-amber-200">⚠️ Shower / Laundry Swap Requests</h2>
                {incomingSwaps.map((sw) => (
                  <div key={sw.id} className="bg-slate-900/90 p-3 rounded-xl text-xs space-y-2">
                    <p>
                      <strong>{sw.requester_name}</strong> wants your slot starting at{' '}
                      <strong>{new Date(sw.proposed_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                      {sw.note ? ` — "${sw.note}"` : ''}
                    </p>
                    <div className="flex gap-2">
                      <button onClick={() => respondSwap(sw, true)} className="bg-emerald-600 px-3 py-1.5 rounded-lg font-bold">Accept Swap</button>
                      <button onClick={() => respondSwap(sw, false)} className="bg-slate-700 px-3 py-1.5 rounded-lg">Decline</button>
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* WHOLE-WEEK RECURRING WORK / SCHOOL SHIFTS */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-base">{editingShiftId ? 'Edit Work / School Shift' : 'Work & School Schedule'}</h2>
                {editingShiftId && (
                  <button onClick={() => { setEditingShiftId(null); setShiftTitle(''); }} className="text-xs text-slate-400">Cancel Edit</button>
                )}
              </div>
              <form onSubmit={saveShift} className="space-y-2.5">
                <input
                  required
                  value={shiftTitle}
                  onChange={(e) => setShiftTitle(e.target.value)}
                  placeholder="Shift / Class (e.g., Work 7-4, Closing Shift, School)"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                />

                <label className="flex items-center gap-2 text-xs text-slate-200 font-medium">
                  <input type="checkbox" checked={isRecurring} onChange={(e) => setIsRecurring(e.target.checked)} />
                  <span>Repeat every week (auto-skips holidays &amp; vacations)</span>
                </label>

                {isRecurring ? (
                  <div className="flex gap-1.5 flex-wrap">
                    {DAY_LABELS.map((lbl, idx) => (
                      <button
                        type="button"
                        key={lbl}
                        onClick={() => toggleDayOfWeek(idx)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                          selectedDays.includes(idx)
                            ? 'bg-indigo-600 border-indigo-400 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    type="date"
                    value={shiftDate}
                    onChange={(e) => setShiftDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-0.5">Start Time</span>
                    <input type="time" value={shiftStart} onChange={(e) => setShiftStart(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs" />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-0.5">End Time</span>
                    <input type="time" value={shiftEnd} onChange={(e) => setShiftEnd(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs" />
                  </div>
                </div>

                <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={autoShowerBeforeShift} onChange={(e) => setAutoShowerBeforeShift(e.target.checked)} />
                    <span>Auto-reserve 20m shower before shift in</span>
                  </label>
                  <select value={autoBathRoom} onChange={(e) => setAutoBathRoom(e.target.value as any)} className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1">
                    <option value="primary_bath">Primary Bath</option>
                    <option value="kids_bath">Kids&apos; Bath</option>
                  </select>
                </div>
                <button className="w-full bg-indigo-600 py-2 rounded-xl text-xs font-bold">
                  {editingShiftId ? 'Update Schedule' : 'Save Schedule'}
                </button>
              </form>

              {/* SAVED RECURRING SCHEDULES LIST */}
              {shifts.filter((s) => s.is_recurring).length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-400">Active Weekly Routines</span>
                  {shifts
                    .filter((s) => s.is_recurring)
                    .map((sh) => {
                      const st = new Date(sh.start_time);
                      const en = new Date(sh.end_time);
                      const stStr = `${String(st.getHours()).padStart(2, '0')}:${String(st.getMinutes()).padStart(2, '0')}`;
                      const enStr = `${String(en.getHours()).padStart(2, '0')}:${String(en.getMinutes()).padStart(2, '0')}`;
                      return (
                        <div key={sh.id} className="flex justify-between items-center bg-slate-800/60 px-3 py-2 rounded-xl text-xs">
                          <div>
                            <strong>{sh.owner_name}:</strong> {sh.title} ({formatHM(stStr)}–{formatHM(enStr)})
                            <div className="text-[10px] text-indigo-300">
                              {(sh.days_of_week || []).map((d: number) => DAY_LABELS[d]).join(', ')}
                              {sh.auto_shower_room ? ` · Auto-shower (${sh.auto_shower_room === 'primary_bath' ? 'Primary' : "Kids'"})` : ''}
                            </div>
                          </div>
                          {sh.owner_id === myProfile.id && (
                            <div className="flex gap-2">
                              <button onClick={() => startEditShift(sh)} className="text-sky-400">Edit</button>
                              <button onClick={() => deleteShift(sh.id)} className="text-rose-400">✕</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </section>

            {/* HOLIDAYS, VACATIONS & PERSONAL PTO */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-base">Holidays, Vacations &amp; PTO (Auto-Skip Shifts)</h2>
              <form onSubmit={addException} className="space-y-2">
                <input
                  required
                  value={excTitle}
                  onChange={(e) => setExcTitle(e.target.value)}
                  placeholder="Holiday or Trip (e.g., Christmas Day, Family Vacation, PTO)"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-0.5">Start Date</span>
                    <input type="date" value={excStartDate} onChange={(e) => { setExcStartDate(e.target.value); if (excEndDate < e.target.value) setExcEndDate(e.target.value); }} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs" />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-0.5">End Date</span>
                    <input type="date" value={excEndDate} onChange={(e) => setExcEndDate(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <select value={excForAll ? 'all' : 'me'} onChange={(e) => setExcForAll(e.target.value === 'all')} className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5">
                    <option value="all">Whole Family Holiday / Vacation</option>
                    <option value="me">Just Me (Personal PTO / Day Off)</option>
                  </select>
                  <button className="bg-emerald-600 px-4 py-1.5 rounded-xl font-bold">Add Time Off</button>
                </div>
              </form>
              {exceptions.length > 0 && (
                <div className="space-y-1.5">
                  {exceptions.map((ex) => (
                    <div key={ex.id} className="flex justify-between items-center bg-emerald-950/30 border border-emerald-800/60 px-3 py-1.5 rounded-xl text-xs">
                      <span>
                        🌴 <strong>{ex.title}</strong> ({ex.start_date === ex.end_date ? ex.start_date : `${ex.start_date} to ${ex.end_date}`}) — {ex.applies_to_all ? 'All' : ex.owner_name}
                      </span>
                      <button onClick={() => deleteException(ex.id)} className="text-rose-400">✕</button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* ADVANCE SHOWER & LAUNDRY SCHEDULER */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-base">Book Extra Shower or Laundry</h2>
              <form onSubmit={(e) => bookSlot(e)} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <select value={slotType} onChange={(e) => setSlotType(e.target.value as any)} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs">
                    <option value="primary_bath">🚿 Primary Bath (Dave &amp; Emily)</option>
                    <option value="kids_bath">🚿 Kids&apos; Bath (Cameron, Ethan, Peyton)</option>
                    <option value="laundry">🧺 Laundry Washer/Dryer</option>
                  </select>
                  <select value={slotMins} onChange={(e) => setSlotMins(Number(e.target.value))} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs">
                    <option value={15}>15 mins</option>
                    <option value={20}>20 mins</option>
                    <option value={30}>30 mins</option>
                    <option value={45}>45 mins (Wash/Dry)</option>
                    <option value={60}>60 mins</option>
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input type="date" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs" />
                  <input type="time" value={slotTime} onChange={(e) => setSlotTime(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs" />
                  <button className="bg-blue-600 rounded-xl text-xs font-bold">Reserve</button>
                </div>
              </form>

              {clashInfo && (
                <div className="p-3 bg-rose-950/60 border border-rose-500 rounded-xl text-xs space-y-2">
                  <p className="font-bold text-rose-200">Time Clash: {clashInfo.conflictSlot.label} is already booked then.</p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => bookSlot(undefined, clashInfo.altBefore)} className="bg-emerald-700 px-3 py-1.5 rounded-lg font-semibold">
                      Book {clashInfo.altBefore.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} Instead
                    </button>
                    <button onClick={() => bookSlot(undefined, clashInfo.altAfter)} className="bg-emerald-700 px-3 py-1.5 rounded-lg font-semibold">
                      Book {clashInfo.altAfter.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} Instead
                    </button>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input value={swapNote} onChange={(e) => setSwapNote(e.target.value)} placeholder={`Ask ${clashInfo.conflictSlot.owner_name} to swap (reason)...`} className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5" />
                    <button onClick={sendSwapRequest} className="bg-amber-600 px-3 py-1.5 rounded-lg font-bold">Request Swap</button>
                  </div>
                </div>
              )}
            </section>

            {/* 7-DAY VISUAL SCHEDULE GRID */}
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-base">7-Day Household Schedule</h2>
              <div className="space-y-3">
                {weekDays.map((day) => {
                  const dayYMD = toLocalYMD(day);
                  const dow = day.getDay();

                  const dayExceptions = exceptions.filter(
                    (ex) => dayYMD >= ex.start_date && dayYMD <= ex.end_date
                  );

                  // Combine one-off shifts on this local YMD + recurring shifts matching day-of-week (unless skipped by exception)
                  const activeDayShifts = shifts.filter((sh) => {
                    const isBlockedForOwner = dayExceptions.some(
                      (ex) => ex.applies_to_all || ex.owner_id === sh.owner_id
                    );
                    if (isBlockedForOwner) return false;

                    if (sh.is_recurring) {
                      return Array.isArray(sh.days_of_week) && sh.days_of_week.includes(dow);
                    }
                    return toLocalYMD(new Date(sh.start_time)) === dayYMD;
                  });

                  // Concrete booked slots on this local YMD
                  const concreteSlots = slots.filter((sl) => toLocalYMD(new Date(sl.start_time)) === dayYMD);

                  // Auto-generated pre-shift showers from recurring shifts
                  const recurringShowers = activeDayShifts
                    .filter((sh) => sh.is_recurring && sh.auto_shower_room)
                    .map((sh) => {
                      const st = new Date(sh.start_time);
                      const shStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), st.getHours(), st.getMinutes() - 35);
                      return {
                        id: `auto-${sh.id}-${dayYMD}`,
                        label: `${sh.owner_name} — ${sh.auto_shower_room === 'primary_bath' ? 'Primary Bath' : "Kids' Bath"} (Pre-Shift)`,
                        start_time: shStart.toISOString(),
                        isAuto: true,
                      };
                    });

                  const allDaySlots = [...recurringShowers, ...concreteSlots];

                  return (
                    <div key={dayYMD} className="bg-slate-800/50 border border-slate-800 rounded-xl p-3">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-bold text-slate-200">
                          {day.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                        </span>
                        {dayExceptions.map((ex) => (
                          <span key={ex.id} className="text-[10px] bg-emerald-800/70 text-emerald-200 px-2 py-0.5 rounded-full">
                            🌴 {ex.title} ({ex.applies_to_all ? 'Family Off' : `${ex.owner_name} Off`})
                          </span>
                        ))}
                      </div>

                      {activeDayShifts.length === 0 && allDaySlots.length === 0 && (
                        <p className="text-[11px] text-slate-500">Open day — no shifts or showers scheduled</p>
                      )}

                      <div className="space-y-1.5">
                        {activeDayShifts.map((sh) => {
                          const st = new Date(sh.start_time);
                          const en = new Date(sh.end_time);
                          return (
                            <div key={`${sh.id}-${dayYMD}`} className="flex justify-between items-center text-xs bg-slate-900 px-2.5 py-1.5 rounded-lg border-l-4" style={{ borderColor: sh.color_hex }}>
                              <span>
                                <strong>{sh.owner_name}:</strong> {sh.title} (
                                {st.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}–
                                {en.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                              </span>
                              {!sh.is_recurring && sh.owner_id === myProfile.id && (
                                <button onClick={() => deleteShift(sh.id)} className="text-rose-400 ml-2">✕</button>
                              )}
                            </div>
                          );
                        })}
                        {allDaySlots.map((sl: any) => (
                          <div key={sl.id} className="flex justify-between items-center text-xs bg-slate-900/80 px-2.5 py-1.5 rounded-lg">
                            <span>
                              {sl.label} @ {new Date(sl.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <div className="flex items-center gap-2">
                              {sl.resource_type === 'laundry' && (
                                <button onClick={() => nudgeLaundry(sl)} className="text-[10px] bg-amber-700 px-2 py-0.5 rounded">🔔 Nudge</button>
                              )}
                              {!sl.isAuto && sl.owner_id === myProfile.id && (
                                <button onClick={() => deleteSlot(sl.id)} className="text-rose-400">✕</button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: GROCERIES */}
        {tab === 'groceries' && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h2 className="font-bold text-base mb-3">Color-Coded Grocery Wish List</h2>
            <form onSubmit={addGrocery} className="flex gap-2 mb-4">
              <input value={groceryInput} onChange={(e) => setGroceryInput(e.target.value)} placeholder="Add item to grocery order..." className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
              <button className="bg-emerald-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
            </form>
            <div className="space-y-2">
              {groceries.filter((g) => !g.is_ordered).map((g) => (
                <label key={g.id} onClick={() => toggleGrocery(g.id, g.is_ordered)} className="flex items-center justify-between bg-slate-800/70 p-3 rounded-xl text-sm cursor-pointer">
                  <div className="flex items-center gap-3">
                    <input type="checkbox" checked={g.is_ordered} readOnly className="w-4 h-4" />
                    <span>{g.item_name}</span>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded-full text-white font-semibold" style={{ backgroundColor: g.color_hex }}>{g.owner_name}</span>
                </label>
              ))}
            </div>
          </section>
        )}

        {/* TAB 4: CHORES */}
        {tab === 'chores' && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
            <h2 className="font-bold text-base">Household Chores</h2>
            <form onSubmit={addChore} className="flex gap-2">
              <input value={choreInput} onChange={(e) => setChoreInput(e.target.value)} placeholder="Add a chore..." className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
              <button className="bg-purple-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
            </form>
            <div className="space-y-2">
              {chores.map((c) => (
                <label key={c.id} onClick={() => toggleChore(c.id, c.is_completed)} className="flex items-center justify-between bg-slate-800/70 p-3 rounded-xl text-sm cursor-pointer">
                  <div className="flex items-center gap-3">
                    <input type="checkbox" checked={c.is_completed} readOnly className="w-4 h-4" />
                    <span className={c.is_completed ? 'line-through text-slate-500' : ''}>{c.title}</span>
                  </div>
                  {c.completed_by_name && <span className="text-xs text-emerald-400">✓ {c.completed_by_name}</span>}
                </label>
              ))}
            </div>
          </section>
        )}

        {/* TAB 5: GARAGE */}
        {tab === 'garage' && (
          <div className="space-y-4">
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-base">Add My Vehicle</h2>
              <p className="text-xs text-slate-400">Service reminders and flagged issues alert both the driver and Dave automatically.</p>
              <form onSubmit={addVehicle} className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input required value={carName} onChange={(e) => setCarName(e.target.value)} placeholder="Vehicle (e.g., 2021 GMC Acadia)" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs" />
                  <input type="number" value={carOdometer} onChange={(e) => setCarOdometer(e.target.value)} placeholder="Current Miles" className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input value={carServiceType} onChange={(e) => setCarServiceType(e.target.value)} placeholder="Next Service" className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-2 text-xs" />
                  <input type="number" value={carDueOdometer} onChange={(e) => setCarDueOdometer(e.target.value)} placeholder="Due at Miles" className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-2 text-xs" />
                  <input type="date" value={carDueDate} onChange={(e) => setCarDueDate(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-2 text-xs" />
                </div>
                <button className="w-full bg-blue-600 py-2 rounded-xl text-xs font-bold">Save Vehicle</button>
              </form>
            </section>

            <section className="space-y-3">
              <h2 className="font-bold text-sm text-slate-300">{myProfile.is_mechanic ? 'All Family Vehicles (Mechanic View)' : 'My Vehicles'}</h2>
              {visibleVehicles.map((v) => (
                <div key={v.id} className={`bg-slate-900 border rounded-2xl p-4 space-y-2 ${v.needs_attention ? 'border-amber-500' : 'border-slate-800'}`}>
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-sm">{v.vehicle_name}</h3>
                      <p className="text-xs text-slate-400">Driver: {v.owner_name}</p>
                    </div>
                    <span className="text-xs bg-slate-800 px-2.5 py-1 rounded-full">{Number(v.current_odometer || 0).toLocaleString()} mi</span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Next: <strong>{v.next_service_type}</strong>
                    {v.due_odometer ? ` @ ${Number(v.due_odometer).toLocaleString()} mi` : ''}
                    {v.due_date ? ` or by ${v.due_date}` : ''}
                  </p>
                  {v.needs_attention && (
                    <div className="bg-amber-950/60 border border-amber-600 rounded-xl p-2 text-xs text-amber-200 flex justify-between items-center">
                      <span>⚠️ {v.attention_note}</span>
                      {myProfile.is_mechanic && (
                        <button onClick={() => clearVehicleIssue(v)} className="bg-emerald-600 text-white px-2 py-1 rounded text-[11px] font-bold">Mark Fixed</button>
                      )}
                    </div>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button onClick={() => { const val = prompt('Enter updated odometer reading:', String(v.current_odometer || '')); if (val) updateVehicleOdometer(v, val); }} className="bg-slate-800 border border-slate-700 px-3 py-1.5 rounded-lg text-xs">Update Miles</button>
                    <button onClick={() => flagVehicleIssue(v)} className="bg-amber-700/40 border border-amber-600 text-amber-200 px-3 py-1.5 rounded-lg text-xs">Flag Issue / Notify Dave</button>
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* TAB 6: MORE */}
        {tab === 'more' && (
          <div className="space-y-4">
            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-base">Family &amp; Extended Events</h2>
              <form onSubmit={addEvent} className="flex gap-2">
                <input value={eventInput} onChange={(e) => setEventInput(e.target.value)} placeholder="Add game, dinner, or family event..." className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                <button className="bg-sky-600 px-4 py-2 rounded-xl text-sm font-semibold">Add</button>
              </form>
              <div className="space-y-2">
                {events.map((ev) => (
                  <div key={ev.id} className="bg-slate-800/70 p-2.5 rounded-xl text-xs">{ev.title}</div>
                ))}
              </div>
            </section>

            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-base">Recipe Vault</h2>
              <form onSubmit={addRecipe} className="space-y-2">
                <input value={recipeTitle} onChange={(e) => setRecipeTitle(e.target.value)} placeholder="Recipe name..." className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" />
                <div className="flex gap-2">
                  <input value={recipeIngredients} onChange={(e) => setRecipeIngredients(e.target.value)} placeholder="Ingredients / notes..." className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs" />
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

            <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
              <h2 className="font-bold text-base">My Private Bills, Allowance &amp; Requests</h2>
              <p className="text-xs text-slate-400">Encrypted &amp; locked strictly to {myProfile.display_name}&apos;s login.</p>
              <form onSubmit={addLedger} className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <select value={billType} onChange={(e) => setBillType(e.target.value as any)} className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs">
                    <option value="allowance">Allowance</option>
                    <option value="money_request">Money Request</option>
                    <option value="bill">Personal Bill</option>
                  </select>
                  <input value={billTitle} onChange={(e) => setBillTitle(e.target.value)} placeholder="Description" className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs" />
                  <input type="number" step="0.01" value={billAmount} onChange={(e) => setBillAmount(e.target.value)} placeholder="$0.00" className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs" />
                </div>
                <button className="w-full bg-indigo-600 py-2 rounded-xl text-xs font-bold">Add Private Entry</button>
              </form>
              <div className="space-y-1.5">
                {ledger.map((item) => (
                  <div key={item.id} className="bg-slate-800/70 p-2.5 rounded-xl text-xs flex justify-between">
                    <span>{item.title} — <strong>${Number(item.amount).toFixed(2)}</strong></span>
                    <span className="uppercase text-[10px] text-indigo-300">{item.entry_type.replace('_', ' ')}</span>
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
