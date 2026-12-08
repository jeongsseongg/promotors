import React from 'react';
import {Switch, Text} from 'react-native';
import TestRenderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import App from '../../../App';
import {Button, Choice, Field} from '../../../components/Controls';
import {createQaEnvironment} from '../../../qa/fixture-services';
import {Calendar, dateKey} from '../Calendar';
import {brands} from '../vehicleCatalog.data';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
  SafeAreaView: require('react-native').View,
}));
Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});

async function selectSchedule(tree: ReactTestRenderer) {
  const choose = (label: string) => act(async () => {
    const choice = tree.root.findAllByType(Choice).find(node => node.props.label === label)!;
    expect(choice.props.disabled).not.toBe(true);
    choice.props.onPress();
  });
  await choose('프로모터스 안산점');
  const date = new Date();
  date.setDate(date.getDate() + 3);
  if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  await act(async () => {tree.root.findByType(Calendar).props.onSelect(dateKey(date));});
  await choose('10:00');
}

it('지점과 일정 뒤 차량과 연락처를 받고, 항목 선택과 동의 뒤 한 번만 예약한다', async () => {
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
    expect(text()).toContain('예약 지점 선택');
    expect(fields()).toHaveLength(0);
    await selectSchedule(tree);
    expect(text()).toContain('수입차 브랜드를 선택하세요');
    expect(text()).not.toContain('정비 항목 선택');
    await accessible('벤츠');
    await accessible('E-Class');
    expect(text()).toContain('연식을 입력하세요');
    await press('다음');
    expect(fields().map(field => field.props.label)).toEqual(['차량번호']);
    await fill('차량번호', '123가4567');
    expect(fields().map(field => field.props.label)).toEqual(['차량번호', '성함']);
    await fill('성함', '테스트 고객');
    await fill('전화번호', '010-0000-0000');
    await press('정비 항목 선택');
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

it('로그인한 회원은 등록 차량으로 일정 다음에 정비 항목을 선택하고 회원 예약을 신청한다', async () => {
  const fixture = createQaEnvironment({screen: 'booking'}, 'data:image/png;base64,qa');
  const memberCreate = jest.spyOn(fixture.services.bookings, 'create');
  const guestCreate = jest.spyOn(fixture.services.guest, 'create');
  let tree!: ReactTestRenderer;
  await act(async () => {tree = TestRenderer.create(<App services={fixture.services} push={fixture.push} initialRoute={fixture.initialRoute}/>);});
  const text = () => tree.root.findAllByType(Text).flatMap(node => node.props.children).join(' ');
  const press = (label: string) => act(async () => {tree.root.findAllByType(Button).find(node => node.props.label === label)!.props.onPress();});
  try {
    await selectSchedule(tree);
    expect(text()).toContain('BMW 520d');
    expect(text()).toContain('정비 항목 선택');
    expect(text()).toContain('BMW 520d');
    expect(tree.root.findAllByType(Field).map(field => field.props.label)).toEqual(['요청사항']);
    await act(async () => {tree.root.findAllByType(Choice).find(node => node.props.label === '엔진오일 교환')!.props.onPress();});
    await press('예약 신청하기');
    expect(memberCreate).toHaveBeenCalledWith(expect.objectContaining({branch: '프로모터스 안산점', time: '10:00', services: ['엔진오일 교환']}));
    expect(guestCreate).not.toHaveBeenCalled();
    expect(text()).toContain('예약 신청이 접수되었어요.');
  } finally {await act(async () => {tree.unmount();});}
});

it('회원은 정비 항목을 유지하면서 예약 차량을 추가하고 다시 선택할 수 있다', async () => {
  const fixture = createQaEnvironment({screen: 'booking'}, 'data:image/png;base64,qa');
  const save = jest.spyOn(fixture.services.account, 'addVehicle');
  const submit = jest.spyOn(fixture.services.bookings, 'create');
  let tree!: ReactTestRenderer;
  await act(async () => {tree = TestRenderer.create(<App services={fixture.services} push={fixture.push} initialRoute={fixture.initialRoute}/>);});
  const accessible = (label: string) => act(async () => {
    const control = tree.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0];
    expect(control).toBeDefined();
    await control.props.onPress();
  });
  const press = (label: string) => act(async () => {
    await tree.root.findAllByType(Button).find(node => node.props.label === label)!.props.onPress();
  });
  const option = (label: string) => tree.root.findAllByType(Choice).find(node => node.props.label === label)!;
  const text = () => tree.root.findAllByType(Text).flatMap(node => node.props.children).join(' ');
  try {
    await selectSchedule(tree);
    await act(async () => option('엔진오일 교환').props.onPress());
    await accessible('차량 추가');
    await accessible('벤츠');
    await accessible('E-Class');
    await press('다음');
    await act(async () => tree.root.findAllByType(Field).find(node => node.props.label === '차량번호')!.props.onChangeText('123다4567'));
    await press('차량 등록');
    expect(save).toHaveBeenCalledWith('123다4567', '벤츠 E-Class');
    expect(text()).toContain('123다4567');
    expect(option('엔진오일 교환').props.selected).toBe(true);
    await accessible('차량 변경');
    await act(async () => option('BMW 520d · ' + fixture.services.session.snapshot().profile?.car).props.onPress());
    expect(text()).toContain('BMW 520d');
    await accessible('차량 변경');
    await act(async () => option('벤츠 E-Class · 123다4567').props.onPress());
    await press('예약 신청하기');
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({vehicleId: 'qa-vehicle-1', services: ['엔진오일 교환']}));
  } finally {await act(async () => {tree.unmount();});}
});
