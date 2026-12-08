import React, {useCallback, useRef, useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {Screen} from '../../components/Screen';
import {Button, Choice} from '../../components/Controls';
import {useNav, useServices} from '../../components/AppContext';
import {DataState, useResource} from '../../components/DataState';
import {availableSlots} from '../../domain/booking-hours';
import type {BookingInput, MemberVehicle} from '../../domain/types';
import {Calendar, dateKey, monthRange} from './Calendar';
import {GuestReview, ServiceFields} from './BookingForm';
import {emptyVehicle, VehicleIntake, vehicleModelName} from './GuestIntake';
import {ui} from '../../theme/styles';
import {BookingHeader} from './ReserveEntry';
import {bookingEntryStyles as styles} from './bookingEntryStyles';
import {BookingVehicle, BookingVehicleList} from './BookingVehicle';

function useReservation() {
  const services = useServices(), nav = useNav(), session = services.session.snapshot();
  const [month, setMonth] = useState(new Date()), [branch, setBranch] = useState(''), [date, setDate] = useState(''), [time, setTime] = useState('');
  const [step, setStep] = useState<'schedule' | 'vehicle' | 'services' | 'review'>('schedule');
  const [selected, setSelected] = useState<string[]>([]), [memo, setMemo] = useState('');
  const [vehicle, setVehicle] = useState<MemberVehicle | null>(null);
  const [garageStage, setGarageStage] = useState<'list' | 'add' | null>(null);
  const [guest, setGuest] = useState(emptyVehicle), [agreed, setAgreed] = useState(false);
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
  const garage = useResource(useCallback(() => session.authenticated && session.role === 'customer'
    ? services.account.vehicles() : Promise.resolve([]), [services, session.authenticated, session.role, session.profile?.id]));
  const primary = session.profile?.car ? {id: '', car: session.profile.car, model: session.profile.model || ''} : null;
  const bookingVehicle = vehicle ?? primary ?? garage.data?.[0] ?? null;
  const slots = setup.data && date ? availableSlots(setup.data.hours, branch, date, occupied.data || []) : [];
  const input: BookingInput = {branch, date, time, services: selected, memo: memo.trim(), ...(session.authenticated && bookingVehicle?.id ? {vehicleId: bookingVehicle.id} : {})};
  async function submit() {
    if (submitting.current) return;
    setError('');
    if (!branch || !date || !time) {setError('방문 지점과 날짜, 시간을 선택해 주세요.'); return;}
    if (session.authenticated && !bookingVehicle?.car) {setError('예약할 차량을 선택해 주세요.'); return;}
    if (!selected.length) {setError('정비 항목을 하나 이상 선택해 주세요.'); return;}
    if (!slots.some(slot => slot.time === time && slot.available) || occupied.loading || occupied.error) {
      setStep('schedule'); setTime(''); setError('예약 가능한 시간을 다시 선택해 주세요.'); return;
    }
    if (!session.authenticated && (!guest.model || step !== 'review' || !agreed)) {
      setError('개인정보 수집·이용에 동의해 주세요.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const saved = session.authenticated ? await services.bookings.create(input) : await services.guest.create({
        ...input, name: guest.name, model: vehicleModelName(guest), car: guest.car, phone: guest.phone,
        privacyConsent: true, ...(guest.year ? {vehicleYear: Number(guest.year)} : {}),
      });
      setDone(saved.date + ' ' + saved.time + ' · ' + saved.branch);
    } catch (e) {setError(e instanceof Error ? e.message : '예약을 접수하지 못했습니다. 다시 시도해 주세요.'); void occupied.reload();}
    finally {submitting.current = false; setBusy(false);}
  }
  const chooseTime = (value: string) => {
    setTime(value);
    setError('');
    setStep(session.authenticated && session.role === 'customer' ? 'services' : 'vehicle');
  };
  const chooseVehicle = (value: MemberVehicle) => {
    setVehicle(value.id ? value : null);
    setGarageStage(null);
    setError('');
  };
  const addVehicle = async (draft: typeof guest) => {
    const saved = await services.account.addVehicle(draft.car, vehicleModelName(draft));
    chooseVehicle(saved);
    void garage.reload();
  };
  const changeMonth = (value: Date) => {setMonth(value); setDate(''); setTime('');};
  const changeBranch = (value: string) => {setBranch(value); setDate(''); setTime(''); setStep('schedule'); setError('');};
  const back = () => {
    if (submitting.current) return;
    setError('');
    if (step === 'review') {setAgreed(false); setStep('services');}
    else if (step === 'services') setStep(session.authenticated ? 'schedule' : 'vehicle');
    else if (step === 'vehicle') setStep('schedule');
    else if (branch) changeBranch('');
    else nav.back();
  };
  const next = () => {
    setError('');
    if (!session.authenticated && step === 'services') {
      if (selected.length) setStep('review');
      else setError('정비 항목을 하나 이상 선택해 주세요.');
    } else void submit();
  };
  return {session, nav, month, branch, date, time, setDate, setTime, step, selected, setSelected, memo, setMemo,
    guest, onVehicle: (draft: typeof guest) => {setGuest(draft); setStep('services');}, agreed, setAgreed,
    input, busy, error, done, setup, occupied, slots, changeMonth, changeBranch, back, next, chooseTime,
    primary, bookingVehicle, garage, garageStage, setGarageStage, chooseVehicle, addVehicle};
}
type Reservation = ReturnType<typeof useReservation>;
export function ReserveScreen() {
  const value = useReservation(), {session, nav, branch, step, done, setup, error, busy, time} = value;
  const guest = !session.authenticated;
  if (!guest && value.garageStage === 'list') return <BookingVehicleList primary={value.primary} garage={value.garage}
    selected={value.bookingVehicle?.id} onChoose={value.chooseVehicle} onAdd={() => value.setGarageStage('add')}
    onBack={() => value.setGarageStage(null)}/>;
  if (!guest && value.garageStage === 'add') return <VehicleIntake initial={emptyVehicle} purpose="garage"
    onClose={() => value.setGarageStage(null)} onBack={() => value.setGarageStage('list')} onComplete={value.addVehicle}/>;
  if (guest && step === 'vehicle') return <VehicleIntake initial={value.guest} purpose="booking" onClose={nav.back}
    onBack={value.back} onComplete={value.onVehicle}/>;
  if (done) return <Screen title="예약 신청 완료" plain hideHeader onBack={() => nav.go({name: 'home'})} contentStyle={styles.content}>
    <BookingHeader title="예약 신청 완료" onClose={() => nav.go({name: 'home'})}/><View style={styles.resultBody}><Text style={styles.heading}>예약 신청이 접수되었어요.</Text>
    <Text style={styles.body}>{done}</Text><Text style={styles.body}>{guest ? '매장에서 확인하면 예약이 확정됩니다.' : '매장에서 확인하면 예약이 확정됩니다. 알림과 예약 내역에서 확인해 주세요.'}</Text>
    <Button brand appearance="modal" label={guest ? '확인' : '예약 확인'} onPress={() => nav.go({name: guest ? 'home' : 'bookings'})}/></View></Screen>;
  const title = step === 'review' ? '예약 확인' : step === 'services' ? '정비 항목 선택' : branch ? '방문 날짜와 시간 선택' : '예약 지점 선택';
  const actionLabel = guest && step === 'services' ? '다음' : '예약 신청하기';
  const garageEnabled = !guest && !busy && !!value.garage.data;
  return <Screen key={step} title="정비 예약" plain hideHeader onBack={value.back} testID="reserve-screen" contentStyle={styles.content}
    footer={step === 'schedule' ? undefined : <View style={ui.stack}>
      {error ? <Text accessibilityRole="alert" style={ui.error}>{error}</Text> : null}
      <Button brand appearance="modal" label={actionLabel} busy={busy}
        disabled={!guest && !value.bookingVehicle?.car} onPress={value.next} testID="reserve-next"/>
    </View>}>
    <BookingHeader title={title} onClose={busy ? () => {} : nav.back} onBack={branch && !busy ? value.back : undefined}/>
    <DataState loading={setup.loading && !setup.data} error={setup.error} onRetry={setup.reload}/>
    {!branch ? <BookingBranches value={value}/> : step === 'review' ? <GuestReview guest={value.guest} input={value.input} agreed={value.agreed} onAgree={value.setAgreed}/> :
      step === 'services' ? <View style={ui.stack}>
        <Text style={styles.appointment}>{branch} · {value.date} {time}</Text>
        <BookingVehicle car={guest ? value.guest.car : value.bookingVehicle?.car}
          model={guest ? vehicleModelName(value.guest) : value.bookingVehicle?.model}
          onChange={garageEnabled ? () => value.setGarageStage('list') : undefined}
          onAdd={garageEnabled ? () => value.setGarageStage('add') : undefined}/>
        <ServiceFields products={setup.data?.content.products || []} selected={value.selected} onSelect={value.setSelected} memo={value.memo} onMemo={value.setMemo}/>
      </View> : <BookingSchedule value={value}/>}
    {step === 'schedule' && error ? <Text accessibilityRole="alert" style={[ui.error, styles.formError]}>{error}</Text> : null}
  </Screen>;
}
function BookingBranches({value}: {value: Reservation}) {
  return <View style={styles.branches}>{value.setup.data?.content.branches.map(row => <Choice key={row.name} label={row.name} appearance="branch"
    selected={value.branch === row.name} onPress={() => value.changeBranch(row.name)}/>)}</View>;
}
function BookingSchedule({value}: {value: Reservation}) {
  const {branch, date, month, setup, occupied, slots, time} = value;
  return <View style={ui.stack}><Text style={styles.appointment}>{branch}</Text>
    <Calendar month={month} selected={date} onMonth={value.changeMonth} onSelect={key => {value.setDate(key); value.setTime('');}}
      disabledDate={key => key < dateKey(new Date()) || (!!setup.data && !availableSlots(setup.data.hours, branch, key, []).some(slot => slot.available))}/>
    <DataState loading={occupied.loading && !occupied.data} error={occupied.error} onRetry={occupied.reload}/>
    {date ? <View style={ui.stack}><Text style={styles.heading}>{date} 예약 시간 선택</Text><View style={styles.slots}>{slots.map(slot => {
      const disabled = !slot.available || occupied.loading || !!occupied.error, active = time === slot.time;
      return <View key={slot.time} style={styles.slotWrap}><Choice appearance="slot" label={slot.time + (slot.available ? '' : '\n' + (slot.reason || '예약마감'))}
        selected={active} disabled={disabled} onPress={() => value.chooseTime(slot.time)}/></View>;
    })}</View></View> : <Text style={styles.hint}>날짜를 선택하면 예약 가능한 시간이 표시됩니다.</Text>}
    <Pressable accessibilityRole="button" accessibilityLabel="지점 다시 선택" onPress={() => value.changeBranch('')} style={styles.link}><Text style={styles.linkText}>지점 다시 선택</Text></Pressable>
  </View>;
}
