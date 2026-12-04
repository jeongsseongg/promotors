import React, {useRef, useState} from 'react';
import {AccessibilityInfo, Animated, Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {Button, Field} from '../../components/Controls';
import {Screen} from '../../components/Screen';
import {color, font} from '../../theme/tokens';
import {ui} from '../../theme/styles';
import {bookingEntryStyles} from './bookingEntryStyles';
import {BookingHeader} from './ReserveEntry';
import {brands} from './vehicleCatalog.data';

export type VehicleBrand = {id: string; name: string; aliases: string; logo?: number; models: readonly {name: string; photo: number}[]};
const normalize = (text: string) => text.toLocaleLowerCase('ko-KR').replaceAll('클래스', 'class').replaceAll('시리즈', 'series').normalize('NFKD').replace(/[\s\p{P}]/gu, '');
const domestic = /^(?:현대|기아|제네시스|르노(?:코리아|삼성)?|쌍용|쉐보레|대우|한국지엠|hyundai|kia|genesis|chevrolet|kgm|kg모빌리티)(?:자동차|모터스|motors)?$/i;

type Props = {title: string; brand: VehicleBrand | null; onClose: () => void; onBack?: () => void; onBrand: (brand: VehicleBrand) => void; onModel: (model: string) => void};
export function VehiclePicker({title, brand, onClose, onBack, onBrand, onModel}: Props) {
  const [query, setQuery] = useState('');
  const [manual, setManual] = useState(false);
  const [error, setError] = useState('');
  const offset = useRef(new Animated.Value(0)).current;
  const prompt = brand ? '차량명을 작성해주세요' : '브랜드를 작성해주세요';
  const placeholder = brand?.models[0] ? '모델 검색 (예: ' + brand.models[0].name + ')' : '브랜드 검색';
  const search = normalize(query);
  const modelResults = brand?.models.filter(({name}) => normalize(name).includes(search)) ?? [];
  const brandResults = brands.filter(({name, aliases}) => normalize(name + ' ' + aliases).includes(search));

  function startManual() {
    setManual(true);
    setError('');
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!reduced) Animated.sequence([-5, 5, -3, 0].map(toValue => Animated.timing(offset, {toValue, duration: 55, useNativeDriver: true}))).start();
    });
  }
  function confirm() {
    const value = query.trim().replace(/\s+/g, ' ');
    if (!value) {setError(prompt); return;}
    if (brand) {onModel(value); return;}
    if (domestic.test(normalize(value))) {setError('수입차 브랜드를 입력해 주세요.'); return;}
    const existing = brands.find(item => normalize(item.name) === normalize(value));
    onBrand(existing || {id: 'manual', name: value, aliases: '', models: []});
  }
  const direct = manual || !!brand && !brand.models.length;
  return <Screen title={title} plain hideHeader onBack={onBack} testID="guest-intake" contentStyle={bookingEntryStyles.content}
    footer={direct ? undefined : <Button brand appearance="modal" secondary label="목록에 없어요 · 직접 입력" onPress={startManual}/>}>
    <BookingHeader title={title} onClose={onClose} onBack={onBack}/>
    <View style={ui.stack}>
    <Animated.View style={{transform: [{translateX: offset}]}}>
      <Field key={direct ? 'direct' : 'search'} hideLabel label={direct ? prompt : placeholder}
        placeholder={direct ? prompt : placeholder} autoFocus={direct} value={query} maxLength={50}
        onChangeText={value => {setQuery(value); setError('');}} onSubmitEditing={direct ? confirm : undefined}
        returnKeyType={direct ? 'next' : 'search'} error={error} testID="vehicle-search"/>
    </Animated.View>
    {direct ? <View style={ui.stack}>
      <Button brand appearance="modal" label={brand ? '선택 완료' : '다음'} onPress={confirm}/>
      {manual ? <Button brand appearance="modal" secondary label="목록으로" onPress={() => {setError(''); setManual(false);}}/> : null}
    </View> : <>
      {brand ? <View style={ui.stack}>{modelResults.map(model => <Pressable key={model.name} accessibilityRole="button"
        accessibilityLabel={model.name} style={styles.model} onPress={() => onModel(model.name)}>
        <Image source={model.photo} accessible={false} resizeMode="contain" style={styles.photo}/>
        <View style={ui.flex}><Text style={styles.maker}>{brand.name}</Text><Text style={ui.label}>{model.name}</Text></View>
        <Text accessible={false} style={styles.arrow}>›</Text>
      </Pressable>)}</View> : <View style={styles.brands}>{brandResults.map(item => <Pressable key={item.id}
        accessibilityRole="button" accessibilityLabel={item.name} style={styles.brand} onPress={() => onBrand(item)}>
        <Image source={item.logo} accessible={false} resizeMode="contain" style={styles.logo}/>
        <Text style={styles.brandName}>{item.name}</Text>
      </Pressable>)}</View>}
      {!(brand ? modelResults.length : brandResults.length) ? <Text accessibilityRole="alert" style={ui.muted}>검색 결과가 없어요.</Text> : null}
    </>}
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  brands: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  brand: {flexBasis: '31%', minHeight: 76, padding: 8, borderWidth: 1, borderColor: color.border,
    borderRadius: 12, gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surface},
  brandName: {fontFamily: font.bold, fontSize: 15, color: color.navy, textAlign: 'center'},
  logo: {width: 56, height: 32},
  model: {flexDirection: 'row', minHeight: 62, alignItems: 'center', gap: 12, paddingHorizontal: 12,
    borderWidth: 1, borderColor: color.border, borderRadius: 10, backgroundColor: color.surface},
  photo: {width: 78, height: 48},
  maker: {fontFamily: font.medium, fontSize: 12, color: color.muted},
  arrow: {fontSize: 22, color: color.muted},
});
