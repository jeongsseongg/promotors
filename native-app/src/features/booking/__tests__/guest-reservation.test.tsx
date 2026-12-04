import React from 'react';
import {Switch, Text} from 'react-native';
import TestRenderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import App from '../../../App';
import {Button, Choice, Field} from '../../../components/Controls';
import {createQaEnvironment} from '../../../qa/fixture-services';
import {Calendar} from '../Calendar';
import {brands} from '../vehicleCatalog.data';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
  SafeAreaView: require('react-native').View,
}));
Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});

it('차량·연락처를 순서대로 받고, 항목 선택과 동의 뒤 한 번만 예약한다', async () => {
  const fixture = createQaEnvironment({screen: 'guest-booking'}, 'data:image/png;base64,qa');
  const create = jest.spyOn(fixture.services.guest, 'create');
  let tree!: ReactTestRenderer;
  await act(async () => {tree = TestRenderer.create(<App services={fixture.services} push={fixture.push} initialRoute={fixture.initialRoute}/>);});
  const button = (label: string) => tree.root.findAllByType(Button).find(node => node.props.label === label)!;
  const press = async (label: string) => act(async () => {button(label).props.onPress();});
  const accessible = async (label: string) => act(async () => {
    const node = tree.root.findAll(element => element.props.accessibilityLabel === label && typeof element.props.onPress === 'function')[0];
    if (!node) throw new Error(label + ' 버튼을 찾을 수 없습니다.');
    node.props.onPress();
  });
  const choose = async (label: string) => act(async () => {
    const choice = tree.root.findAllByType(Choice).find(node => node.props.label === label)!;
    expect(choice.props.disabled).not.toBe(true);
    choice.props.onPress();
  });
  const fields = () => tree.root.findAllByType(Field);
  const fill = async (label: string, value: string) => act(async () => {
    fields().find(field => field.props.label === label)!.props.onChangeText(value);
  });
  const text = () => tree.root.findAllByType(Text).flatMap(node => node.props.children).join(' ');
  try {
    expect(brands).toHaveLength(25);
    expect(brands.flatMap(brand => brand.models)).toHaveLength(271);
    await accessible('벤츠');
    await accessible('E-Class');
    expect(text()).toContain('연식을 입력하세요');
    await press('다음');
    expect(fields().map(field => field.props.label)).toEqual(['차량번호']);
    await fill('차량번호', '123가4567');
    expect(fields().map(field => field.props.label)).toEqual(['차량번호', '성함']);
    await fill('성함', '테스트 고객');
    await fill('전화번호', '010-0000-0000');
    await press('지점 선택');
    await choose('프로모터스 안산점');
    const calendar = tree.root.findByType(Calendar);
    const future = new Date();
    future.setDate(future.getDate() + 3);
    while (future.getDay() === 0) future.setDate(future.getDate() + 1);
    const day = [future.getFullYear(), String(future.getMonth() + 1).padStart(2, '0'), String(future.getDate()).padStart(2, '0')].join('.');
    await act(async () => {calendar.props.onSelect(day);});
    await choose('10:00');
    await press('예약하기');
    expect(text()).toContain('정비 항목 선택');
    await fill('요청사항', '브레이크 소음 확인');
    await press('다음');
    expect(text()).toContain('정비 항목을 하나 이상 선택해 주세요.');
    await choose('엔진오일 교환');
    await press('다음');
    expect(text()).toContain('예약 확인');
    expect(text()).toContain('벤츠 E-Class');
    expect(text()).not.toContain('예약 확인번호');
    await press('예약 신청하기');
    expect(create).not.toHaveBeenCalled();
    await act(async () => {tree.root.findByType(Switch).props.onValueChange(true);});
    await act(async () => {
      const submit = button('예약 신청하기').props.onPress;
      submit();
      submit();
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      model: '벤츠 E-Class', car: '123가4567', phone: '01000000000', services: ['엔진오일 교환'], privacyConsent: true,
    }));
    expect(create.mock.calls[0][0]).not.toHaveProperty('bookingPin');
    expect(text()).toContain('예약 신청이 접수되었어요.');
  } finally {await act(async () => {tree.unmount();});}
});
