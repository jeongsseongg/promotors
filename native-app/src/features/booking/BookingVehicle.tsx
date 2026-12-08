import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {DataState} from '../../components/DataState';
import {Button, Choice} from '../../components/Controls';
import {Screen} from '../../components/Screen';
import type {MemberVehicle} from '../../domain/types';
import {color, font} from '../../theme/tokens';
import {ui} from '../../theme/styles';
import {BookingHeader} from './ReserveEntry';
import {bookingEntryStyles} from './bookingEntryStyles';

export function BookingVehicle({car, model, onChange, onAdd}: {car?: string; model?: string; onChange?: () => void; onAdd?: () => void}) {
  return <View style={styles.card}>
    <Text style={styles.label}>예약 차량</Text>
    <Text style={styles.model}>{model || (car ? '등록 차량' : '예약할 차량을 추가해 주세요')}</Text>
    {car ? <Text style={styles.plate}>{car}</Text> : null}
    {onAdd ? <View style={styles.actions}>
      {onChange ? <Pressable accessibilityRole="button" accessibilityLabel="차량 변경" onPress={onChange} style={styles.action}><Text style={styles.actionText}>차량 변경</Text></Pressable> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="차량 추가" onPress={onAdd} style={styles.action}><Text style={styles.actionText}>차량 추가</Text></Pressable>
    </View> : null}
  </View>;
}

type Props = {
  primary: MemberVehicle | null; selected?: string;
  garage: {data: MemberVehicle[] | undefined; loading: boolean; error: string; reload: () => Promise<void>};
  onChoose: (vehicle: MemberVehicle) => void; onAdd: () => void; onBack: () => void;
};

export function BookingVehicleList({primary, selected, garage, onChoose, onAdd, onBack}: Props) {
  const vehicles = [...(primary ? [primary] : []), ...(garage.data || [])];
  return <Screen title="예약 차량 선택" plain hideHeader onBack={onBack} contentStyle={bookingEntryStyles.content}
    footer={<Button brand appearance="modal" label="차량 추가" onPress={onAdd}/>}>
    <BookingHeader title="예약 차량 선택" onClose={onBack} onBack={onBack}/>
    <View style={ui.stack}>
      {vehicles.map(vehicle => <Choice key={vehicle.id || 'primary'} appearance="service"
        label={[vehicle.model, vehicle.car].filter(Boolean).join(' · ')} selected={selected === vehicle.id} onPress={() => onChoose(vehicle)}/>)}
      <DataState loading={garage.loading} error={garage.error} onRetry={garage.reload}/>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  card: {padding: 16, backgroundColor: color.background, borderRadius: 14, gap: 4},
  label: {fontFamily: font.semibold, fontSize: 13, color: color.muted},
  model: {fontFamily: font.bold, fontSize: 20, lineHeight: 28, color: color.text},
  plate: {fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: color.muted},
  actions: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4},
  action: {minHeight: 44, justifyContent: 'center', borderRadius: 10, borderWidth: 1,
    borderColor: color.border, backgroundColor: color.surface, paddingHorizontal: 12},
  actionText: {fontFamily: font.semibold, fontSize: 14, color: color.navy},
});
