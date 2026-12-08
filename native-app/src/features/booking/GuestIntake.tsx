import React, {useState} from 'react';
import {Text, View} from 'react-native';
import {Button, Field} from '../../components/Controls';
import {Screen} from '../../components/Screen';
import {ui} from '../../theme/styles';
import {BookingHeader} from './ReserveEntry';
import {bookingEntryStyles as styles} from './bookingEntryStyles';
import {VehiclePicker, type VehicleBrand} from './VehiclePicker';

export type VehicleDraft = {brand: VehicleBrand | null; model: string; year: string; car: string; name: string; phone: string};
export const emptyVehicle: VehicleDraft = {brand: null, model: '', year: '', car: '', name: '', phone: ''};
const headings = {brand: '수입차 브랜드를 선택하세요', model: '모델을 선택해 주세요', year: '연식을 입력하세요', contact: '차량번호를 입력하세요'};
const phoneDigits = (value: string) => value.replace(/\D/g, '');
const cleanPlate = (value: string) => value.trim().replace(/\s/g, '').toUpperCase();
const validPlate = (value: string) => /^[\p{L}\d-]{4,24}$/u.test(value) && /\d/.test(value);
export const vehicleModelName = ({brand, model, year}: VehicleDraft) => {
  const name = brand && !model.toLowerCase().startsWith(brand.name.toLowerCase() + ' ') ? brand.name + ' ' + model : model;
  return year ? name + ' · ' + year + '년식' : name;
};

type Props = {initial: VehicleDraft; purpose: 'booking' | 'signup' | 'profile' | 'garage'; onClose(): void; onBack?: () => void; onComplete(draft: VehicleDraft): void | Promise<void>};
export function VehicleIntake({initial, purpose, onClose, onBack, onComplete}: Props) {
  const [draft, setDraft] = useState(initial);
  const [step, setStep] = useState<keyof typeof headings>('brand');
  const [error, setError] = useState('');
  const saving = React.useRef(false);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(initial.phone ? 2 : 0);
  const guest = purpose === 'booking';
  const move = (next: keyof typeof headings) => {setError(''); setStep(next);};
  const set = (key: 'year' | 'car' | 'name' | 'phone', value: string) => {
    setDraft(current => ({...current, [key]: value}));
    setError('');
    if (guest && key === 'car' && /\d{4}$/.test(cleanPlate(value)) && validPlate(cleanPlate(value))) setVisible(current => Math.max(current, 1));
    if (guest && key === 'name' && value.trim().length >= 2) setVisible(2);
  };
  async function nextContact() {
    if (saving.current) return;
    const car = cleanPlate(draft.car), name = draft.name.trim(), phone = phoneDigits(draft.phone);
    if (!validPlate(car)) {setError('차량번호를 확인해 주세요.'); return;}
    if (!guest) {
      saving.current = true;
      setBusy(true);
      try {await onComplete({...draft, car});}
      catch (e) {setError(e instanceof Error ? e.message : '차량을 등록하지 못했습니다.');}
      finally {saving.current = false; setBusy(false);}
      return;
    }
    if (!visible) {setVisible(1); return;}
    if (!name) {setError('성함을 입력해 주세요.'); return;}
    if (visible === 1) {setVisible(2); return;}
    if (!/^01\d{8,9}$/.test(phone)) {setError('휴대폰번호를 확인해 주세요.'); return;}
    onComplete({...draft, car, name, phone});
  }
  function nextYear() {
    const value = draft.year.trim();
    if (value && (!/^\d{4}$/.test(value) || Number(value) < 1886 || Number(value) > new Date().getFullYear() + 1)) {
      setError('연식을 네 자리로 입력해 주세요.');
      return;
    }
    if (purpose === 'profile') {onComplete({...draft, year: value}); return;}
    setDraft(current => ({...current, year: value}));
    move('contact');
  }
  const previous = step === 'contact' ? 'year' : step === 'year' ? 'model' : 'brand';
  const goBack = () => !saving.current && (step === 'brand' ? (onBack || onClose)() : move(previous));
  const title = step === 'contact' && visible > 0 ? '연락처를 입력하세요' : headings[step];
  if (step === 'brand' || step === 'model') return <VehiclePicker key={step} title={title} brand={step === 'model' ? draft.brand : null}
    onClose={onClose} onBack={goBack}
    onBrand={brand => {setDraft(current => current.brand?.name === brand.name ? current : {...current, brand, model: '', year: ''}); move('model');}}
    onModel={model => {setDraft(current => current.model === model ? current : {...current, model, year: ''}); move('year');}}/>;
  return <Screen key={step} title={title} plain hideHeader onBack={goBack} testID="guest-intake" contentStyle={styles.content}>
    <BookingHeader title={title} onClose={() => {if (!saving.current) onClose();}} onBack={goBack}/>
    {step === 'year' ? <View style={ui.stack}>
      <Text style={ui.label}>{vehicleModelName({...draft, year: ''})}</Text>
      <Field label="연식 · 선택" value={draft.year} onChangeText={value => set('year', value)} keyboardType="number-pad" maxLength={4} placeholder="예: 2022"/>
      <Text style={ui.muted}>연식을 모르시면 비워두고 진행해 주세요.</Text>
      {error ? <Text accessibilityRole="alert" style={ui.error}>{error}</Text> : null}
      <Button brand appearance="modal" label={purpose === 'profile' ? '선택 완료' : '다음'} onPress={nextYear}/>
    </View> : null}
    {step === 'contact' ? <View style={ui.stack}>
      <Field label="차량번호" value={draft.car} onChangeText={value => set('car', value)} onSubmitEditing={nextContact} maxLength={24} placeholder="예: 123가4567"/>
      {visible >= 1 ? <Field label="성함" value={draft.name} onChangeText={value => set('name', value)} onSubmitEditing={nextContact} maxLength={60} placeholder="성함을 입력해 주세요"/> : null}
      {visible >= 2 ? <Field label="전화번호" value={draft.phone} onChangeText={value => set('phone', value)} onSubmitEditing={nextContact} keyboardType="phone-pad" maxLength={18} placeholder="휴대전화 번호를 입력해 주세요"/> : null}
      {error ? <Text accessibilityRole="alert" style={ui.error}>{error}</Text> : null}
      <Button brand appearance="modal" label={guest ? visible === 2 ? '정비 항목 선택' : '다음' : '차량 등록'} busy={busy} onPress={() => void nextContact()}/>
    </View> : null}
  </Screen>;
}
