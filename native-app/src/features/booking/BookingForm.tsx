import React from 'react';
import {Switch, Text, View} from 'react-native';
import {Choice, Field} from '../../components/Controls';
import type {BookingInput, JsonRecord} from '../../domain/types';
import {ui} from '../../theme/styles';
import {vehicleModelName, type VehicleDraft} from './GuestIntake';

export function GuestReview({guest, input, agreed, onAgree}: {guest: VehicleDraft; input: BookingInput; agreed: boolean; onAgree: (value: boolean) => void}) {
  const phone = guest.phone.replace(/^(01\d)(\d{3,4})(\d{4})$/, '$1-$2-$3');
  const rows = [
    ['방문 지점', input.branch], ['방문 일정', input.date + ' · ' + input.time],
    ['예약 차량', vehicleModelName(guest) + ' · ' + guest.car], ['성함', guest.name],
    ['정비 항목', input.services.join(', ')], ['요청사항', input.memo],
  ];
  return <View style={ui.stack}>
    <View style={ui.card}><Text style={ui.muted}>연락처</Text><Text style={ui.heading}>{phone}</Text></View>
    {rows.filter(([, value]) => !!value).map(([label, value]) => <View key={label} style={ui.spread}>
      <Text style={ui.muted}>{label}</Text><Text style={[ui.body, ui.flex]}>{value}</Text>
    </View>)}
    <View style={ui.divider}/>
    <View style={ui.spread}><Text style={[ui.label, ui.flex]}>개인정보 수집·이용 동의</Text><Switch value={agreed} accessibilityLabel="개인정보 수집·이용 동의 (필수)" onValueChange={onAgree}/></View>
    <Text style={ui.muted}>연락처는 예약 확인과 방문 안내에 사용해요.</Text>
  </View>;
}
export function ServiceFields({products, selected, onSelect, memo, onMemo, guest}: {products: JsonRecord[]; selected: string[]; onSelect: (value: string[]) => void; memo: string; onMemo: (value: string) => void; guest?: boolean}) {
  const options = [...new Set([...products.map(row => String(row.name || '')).filter(Boolean), '기타'])];
  const toggle = (name: string) => onSelect(selected.includes(name) ? selected.filter(v => v !== name) : [...selected, name]);
  return <View style={ui.stack}>{guest ? null : <Text style={ui.heading}>어떤 정비가 필요하세요?</Text>}
    <View style={ui.wrap}>{options.map(name => <Choice key={name} label={name} selected={selected.includes(name)} onPress={() => toggle(name)}/>)}</View>
    <Field label="요청사항" placeholder="증상이나 요청사항을 알려주세요." multiline value={memo} onChangeText={onMemo} maxLength={2000}/>
    {guest ? null : <Text style={ui.muted}>방문 일정만 신청합니다. 정비 항목과 금액은 매장에서 상담 후 결정합니다.</Text>}
  </View>;
}
