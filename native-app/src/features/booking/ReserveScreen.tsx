import React, {useCallback, useRef, useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {Screen} from '../../components/Screen';
import {Button, Choice} from '../../components/Controls';
import {useNav, useServices} from '../../components/AppContext';
import {DataState, useResource} from '../../components/DataState';
import {availableSlots} from '../../domain/booking-hours';
import {BookingInput} from '../../domain/types';
import {Calendar, dateKey, monthRange} from './Calendar';
import {GuestReview, ServiceFields} from './BookingForm';
import {emptyGuest, GuestIntake, guestModelName} from './GuestIntake';
import {ui} from '../../theme/styles';
import {BookingHeader} from './ReserveEntry';
import {bookingEntryStyles as styles} from './bookingEntryStyles';

function useReservation() {
  const services = useServices(), nav = useNav(), session = services.session.snapshot();
  const [month, setMonth] = useState(new Date()), [branch, setBranch] = useState(''), [date, setDate] = useState(''), [time, setTime] = useState('');
  const [step, setStep] = useState<0 | 1 | 2>(0), [selected, setSelected] = useState<string[]>([]), [memo, setMemo] = useState('');
  const [guestReady, setGuestReady] = useState(false), [guest, setGuest] = useState(emptyGuest), [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState('');
  const submitting = useRef(false);
  const setup = useResource(useCallback(async () => {
    const [content, hours] = await Promise.all([services.publicContent.load(), services.bookings.hours()]);
    return {content, hours};
  }, [services]));
  const occupied = useResource(useCallback(() => {
    const range = monthRange(month);
    return branch ? services.bookings.availability(branch, range.from, range.to) : Promise.resolve([]);
  }, [services, branch, month]));
  const slots = setup.data && date ? availableSlots(setup.data.hours, branch, date, occupied.data || []) : [];
  const input: BookingInput = {branch, date, time, services: selected, memo: memo.trim()};
  async function submit() {
    if (submitting.current) return;
    setError('');
    if (!branch || !date || !time) {setError('방문 지점과 날짜, 시간을 선택해 주세요.'); return;}
    if (session.authenticated && !selected.length && !input.memo) {setError('정비 항목을 선택하거나 요청사항을 입력해 주세요.'); return;}
    if (!session.authenticated && (!guestReady || !selected.length || step !== 2 || !agreed)) {
      setError('개인정보 수집·이용에 동의해 주세요.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const saved = session.authenticated ? await services.bookings.create(input) : await services.guest.create({
        ...input, name: guest.name, model: guestModelName(guest), car: guest.car, phone: guest.phone,
        privacyConsent: true, ...(guest.year ? {vehicleYear: Number(guest.year)} : {}),
      });
      setDone(saved.date + ' ' + saved.time + ' · ' + saved.branch);
    } catch (e) {setError(e instanceof Error ? e.message : '예약을 접수하지 못했습니다. 다시 시도해 주세요.'); void occupied.reload();}
    finally {submitting.current = false; setBusy(false);}
  }
  const changeMonth = (value: Date) => {setMonth(value); setDate(''); setTime('');};
  const changeBranch = (value: string) => {setBranch(value); setDate(''); setTime(''); setError('');};
  const editGuest = () => {setAgreed(false); setGuestReady(false);};
  const back = () => {
    if (submitting.current) return;
    setError('');
    if (step === 2) {setAgreed(false); setStep(1);}
    else if (step === 1) setStep(0);
    else if (branch) changeBranch('');
    else if (!session.authenticated && guestReady) editGuest();
    else nav.back();
  };
  const next = () => {
    setError('');
    if (!step) setStep(1);
    else if (!session.authenticated && step === 1) {
      if (selected.length) setStep(2);
      else setError('정비 항목을 하나 이상 선택해 주세요.');
    } else void submit();
  };
  return {session, nav, month, branch, date, time, setDate, setTime, step, selected, setSelected, memo, setMemo, guestReady, setGuestReady,
    guest, setGuest, agreed, setAgreed, input, busy, error, done, setup, occupied, slots, changeMonth, changeBranch, back, next, editGuest};
}
type Reservation = ReturnType<typeof useReservation>;
export function ReserveScreen() {
  const value = useReservation(), {session, nav, branch, step, done, setup, error, busy, time, occupied} = value;
  const guest = !session.authenticated;
  if (guest && !value.guestReady) return <GuestIntake initial={value.guest} onClose={nav.back}
    onComplete={draft => {value.setGuest(draft); value.setGuestReady(true);}}/>;
  if (done) return <Screen title="예약 신청 완료" plain hideHeader onBack={() => nav.go({name: 'home'})} contentStyle={styles.content}>
    <BookingHeader title="예약 신청 완료" onClose={() => nav.go({name: 'home'})}/><View style={styles.resultBody}><Text style={styles.heading}>예약 신청이 접수되었어요.</Text>
    <Text style={styles.body}>{done}</Text><Text style={styles.body}>{guest ? '매장에서 확인하면 예약이 확정됩니다.' : '매장에서 확인하면 예약이 확정됩니다. 알림과 예약 내역에서 확인해 주세요.'}</Text>
    <Button brand appearance="modal" label={guest ? '확인' : '예약 확인'} onPress={() => nav.go({name: guest ? 'home' : 'bookings'})}/></View></Screen>;
  const title = guest && step === 2 ? '예약 확인' : guest && step === 1 ? '정비 항목 선택' : branch ? branch + ' 정비예약' : '예약 지점 선택';
  const actionLabel = guest ? step === 2 ? '예약 신청하기' : step ? '다음' : '예약하기' : step ? '예약 신청' : '다음';
  return <Screen key={step} title="정비 예약" plain hideHeader onBack={value.back} testID="reserve-screen" contentStyle={styles.content}>
    <BookingHeader title={title} onClose={busy ? () => {} : nav.back}/><DataState loading={setup.loading && !setup.data} error={setup.error} onRetry={setup.reload}/>
    {!branch ? <BookingBranches value={value}/> : guest && step === 2 ? <GuestReview guest={value.guest} input={value.input} agreed={value.agreed} onAgree={value.setAgreed}/> :
      step ? <View style={ui.stack}>
        {!guest ? <><View style={styles.summary}><Text style={styles.heading}>{branch}</Text><Text style={styles.summaryText}>{value.date} · {time}</Text></View>
          <Text style={styles.summaryText}>{session.profile?.name} · {session.profile?.model} · {session.profile?.car}</Text></> : null}
        <ServiceFields guest={guest} products={setup.data?.content.products || []} selected={value.selected} onSelect={value.setSelected} memo={value.memo} onMemo={value.setMemo}/>
      </View> : <BookingSchedule value={value}/>}
    {error ? <Text accessibilityRole="alert" style={[ui.error, styles.formError]}>{error}</Text> : null}
    {branch && (step || value.date) ? <View style={[styles.actions, styles.formActions]}><View style={styles.flex}><Button brand appearance="modal" label={actionLabel} busy={busy}
      disabled={!step && (!time || occupied.loading || !!occupied.error)} onPress={value.next} testID="reserve-next"/></View>
      {!guest ? <View style={styles.cancel}><Button brand secondary appearance="modal" label={step ? '이전' : '취소'} onPress={value.back}/></View> : null}</View> : null}
    {guest ? <Pressable accessibilityRole="button" disabled={busy} onPress={step ? value.back : value.editGuest} style={styles.link}>
      <Text style={styles.linkText}>{step === 2 ? '‹ 정비 항목 수정' : step ? '‹ 방문 일정 수정' : '‹ 예약 정보 수정'}</Text>
    </Pressable> : null}
  </Screen>;
}
function BookingBranches({value}: {value: Reservation}) {
  return <View style={styles.branches}>{value.setup.data?.content.branches.map(row => <Choice key={row.name} label={row.name} appearance="branch"
    selected={value.branch === row.name} onPress={() => value.changeBranch(row.name)}/>)}</View>;
}
function BookingSchedule({value}: {value: Reservation}) {
  const {session, branch, date, month, setup, occupied, slots, time} = value;
  return <View style={ui.stack}>{session.profile ? <View style={styles.summary}><Text style={styles.summaryText}>{session.profile.car || '-'} · {session.profile.model || '차량명 미입력'} ({session.profile.name || '고객'}님)</Text></View> :
    !session.authenticated ? <View style={styles.summary}><Text style={styles.summaryText}>{guestModelName(value.guest)} · {value.guest.car}</Text></View> : null}
    <Calendar month={month} selected={date} onMonth={value.changeMonth} onSelect={key => {value.setDate(key); value.setTime('');}}
      disabledDate={key => key < dateKey(new Date()) || (!!setup.data && !availableSlots(setup.data.hours, branch, key, []).some(slot => slot.available))}/>
    <DataState loading={occupied.loading && !occupied.data} error={occupied.error} onRetry={occupied.reload}/>
    {date ? <View style={ui.stack}><Text style={styles.heading}>{date} 예약 시간 선택</Text><View style={styles.slots}>{slots.map(slot => {
      const disabled = !slot.available || occupied.loading || !!occupied.error, active = time === slot.time;
      return <View key={slot.time} style={styles.slotWrap}><Choice appearance="slot" label={slot.time + (slot.available ? '' : '\n' + (slot.reason || '예약마감'))}
        selected={active} disabled={disabled} onPress={() => value.setTime(slot.time)}/></View>;
    })}</View></View> : <Text style={styles.hint}>날짜를 선택하면 예약 가능한 시간이 표시됩니다.</Text>}
    <Pressable accessibilityRole="button" accessibilityLabel="지점 다시 선택" onPress={() => value.changeBranch('')} style={styles.link}><Text style={styles.linkText}>지점 다시 선택</Text></Pressable>
  </View>;
}
