import React from 'react';
import {Switch, Text} from 'react-native';
import TestRenderer, {act, ReactTestRenderer} from 'react-test-renderer';
import App from '../../App';
import {Field, MenuRow, Button} from '../../components/Controls';
import {Screen} from '../../components/Screen';
import {TabBar} from '../../components/Navigation';
import {NativeServices} from '../../components/AppContext';
import {createQaEnvironment} from '../../qa/fixture-services';
import {createQaSession} from '../../qa/fixture-session';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context/jest/mock').default,
  SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
  SafeAreaView: require('react-native').View,
}));
Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
const trees: ReactTestRenderer[] = [];
const values = [['아이디', 'signup-example'], ['비밀번호', 'Example12345!'], ['비밀번호 확인', 'Example12345!'],
  ['이름', '예시 가입자'], ['휴대폰번호', '01000000000'],
  ['생일', '1990-01-01'], ['이메일 (선택)', 'example@example.invalid'], ['주소 (선택)', '예시 주소']];

async function mount() {
  const environment = createQaEnvironment({screen: 'mypage'}, 'data:image/png;base64,qa'), auth = createQaSession(false, true);
  const services = {...environment.services, session: auth.session} as unknown as NativeServices;
  let tree!: ReactTestRenderer;
  await act(async () => {tree = TestRenderer.create(<App services={services} push={environment.push} initialRoute={{name: 'signup'}}/>);});
  trees.push(tree); return {tree, auth};
}
function fields(tree: ReactTestRenderer) {return tree.root.findAllByType(Field);}
async function fill(tree: ReactTestRenderer) {
  const press = (label: string) => act(async () => {tree.root.findAllByType(Button).find(row => row.props.label === label)!.props.onPress();});
  const select = (label: string) => act(async () => {tree.root.findAll(row => row.props.accessibilityLabel === label && typeof row.props.onPress === 'function')[0].props.onPress();});
  for (const [label, value] of values) await act(async () => {fields(tree).find(row => row.props.label === label)!.props.onChangeText(value);});
  await press('내 차량 선택');
  await select('벤츠'); await select('E-Class'); await press('다음');
  await act(async () => {fields(tree).find(row => row.props.label === '차량번호')!.props.onChangeText('12가3456');});
  await press('차량 등록');
  await act(async () => {tree.root.findAllByType(Switch).find(row => row.props.accessibilityLabel === '필수 이용 안내 동의')!.props.onValueChange(true);});
}
async function menu(tree: ReactTestRenderer, title: string) {
  await act(async () => {tree.root.findAllByType(MenuRow).find(row => row.props.title === title)!.props.onPress();});
}
async function back(tree: ReactTestRenderer, title: string) {
  await act(async () => {tree.root.findAllByType(Screen).find(row => row.props.title === title)!.props.onBack();});
}
function assertBlank(tree: ReactTestRenderer) {
  for (const [label] of values) expect(fields(tree).find(row => row.props.label === label)?.props.value).toBe('');
  expect(tree.root.findAllByType(Switch).find(row => row.props.accessibilityLabel === '필수 이용 안내 동의')?.props.value).toBe(false);
  expect(tree.root.findAllByType(Button).some(row => row.props.label === '내 차량 선택')).toBe(true);
}
afterEach(async () => {await act(async () => {trees.splice(0).forEach(tree => tree.unmount());});});

test.each(['이용약관', '개인정보 처리방침'])('회원가입 입력과 동의를 보존하고 %s을 읽은 뒤 복귀한다', async title => {
  const {tree} = await mount(); await fill(tree);
  await menu(tree, title); await back(tree, title);
  for (const [label, value] of values) expect(fields(tree).find(row => row.props.label === label)?.props.value).toBe(value);
  expect(tree.root.findAllByType(Text).flatMap(row => row.props.children).join(' ').replace(/\s+/g, ' ')).toContain('벤츠 E-Class · 12가3456');
  expect(tree.root.findAllByType(Switch).find(row => row.props.accessibilityLabel === '필수 이용 안내 동의')?.props.value).toBe(true);
});

test('가입 화면을 완전히 떠났다가 다시 열면 민감 입력이 남지 않는다', async () => {
  const {tree} = await mount(); await fill(tree); await back(tree, '회원가입');
  await act(async () => {tree.root.findByType(TabBar).props.onChange('my');});
  await act(async () => {tree.root.findAll(row => row.props.accessibilityRole === 'tab' && row.props.accessibilityLabel === '회원가입' && typeof row.props.onPress === 'function')[0].props.onPress();});
  assertBlank(tree);
});

test('개인정보 화면에서 다른 기능으로 떠났다가 복귀해도 가입 입력은 폐기된다', async () => {
  const {tree} = await mount(); await fill(tree); await menu(tree, '개인정보 처리방침');
  await act(async () => {tree.root.findAllByType(Button).find(row => row.props.label === '탈퇴·삭제 요청')!.props.onPress();});
  await back(tree, '회원 탈퇴'); await back(tree, '개인정보 처리방침');
  assertBlank(tree);
});

test('약관을 보는 동안 로그인·로그아웃하거나 계정이 바뀌면 이전 가입 입력을 지운다', async () => {
  const {tree, auth} = await mount(); await fill(tree); await menu(tree, '이용약관');
  await act(async () => {await auth.session.loginMember('qa-other', 'not-a-real-password');});
  await act(async () => {auth.update({profile: {id: 'qa-second', name: '다른 예시 계정'}});});
  await act(async () => {await auth.session.logout();});
  await back(tree, '이용약관'); assertBlank(tree);
});

test('내 차에서 사진 목록으로 바꾼 모델과 연식을 저장하고 등록 차량번호를 유지한다', async () => {
  const environment = createQaEnvironment({screen: 'mypage'}, 'data:image/png;base64,qa');
  const save = jest.spyOn(environment.services.account, 'updateProfile');
  let tree!: ReactTestRenderer;
  await act(async () => {tree = TestRenderer.create(<App services={environment.services} push={environment.push} initialRoute={{name: 'profile'}}/>);});
  trees.push(tree);
  const press = (label: string) => act(async () => {tree.root.findAllByType(Button).find(row => row.props.label === label)!.props.onPress();});
  const plate = fields(tree).find(row => row.props.label === '차량번호')!.props.value;
  await press('차량 모델 변경');
  for (const choice of ['벤츠', 'E-Class']) await act(async () => {
    tree.root.findAll(row => row.props.accessibilityLabel === choice && typeof row.props.onPress === 'function')[0].props.onPress();
  });
  await act(async () => {fields(tree).find(row => row.props.label === '연식 · 선택')!.props.onChangeText('2022');});
  await press('선택 완료');
  expect(fields(tree).find(row => row.props.label === '차량번호')?.props).toMatchObject({value: plate, editable: false});
  await press('정보 저장');
  expect(save).toHaveBeenCalledWith(expect.objectContaining({model: '벤츠 E-Class · 2022년식'}));
  expect(save.mock.calls[0][0]).not.toHaveProperty('car');
});
