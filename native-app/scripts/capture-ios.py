import json
import os
import pathlib
import shutil
import subprocess
import sys
import time

root = pathlib.Path(__file__).resolve().parents[1]
output = root / 'qa-results' / 'ios'
output.mkdir(parents=True, exist_ok=True)
app = pathlib.Path(os.environ['RUNNER_TEMP']) / 'IndependentPromotors/Build/Products/Debug-iphonesimulator/Promotors.app'
checker = pathlib.Path(os.environ['RUNNER_TEMP']) / 'verify-native-screen'
scope = os.environ.get('PM_CAPTURE_SCOPE', 'all')
ongoing_only = scope == 'ongoing'

titles = {'home': '정비예약', 'booking': '예약 지점 선택', 'mypage': '예시 고객님, 안녕하세요', 'admin': '예약관리',
          'notifications': '앱 알림 설정', 'updates': '새 버전이 나왔어요', 'setup': '앱 알림이 연결됐어요',
          'setup-denied': '앱 알림을 켜주세요', 'inbox': '프로모터스 알림', 'detail': '예약 상세',
          'customer': '예시 고객님, 안녕하세요', 'login': '회원 로그인', 'guest-booking': '수입차 브랜드를 선택하세요', 'admin-mypage': '관리자님, 안녕하세요', 'branches': '매장안내', 'work-detail': '정비 상세', 'branch-accounts': '업체 계정 관리'}

def sim(*args):
    return subprocess.check_output(['xcrun', 'simctl', *args], timeout=90)

def available_devices():
    try:
        listing = sim('list', 'devices', 'available', '-j')
    except subprocess.TimeoutExpired:
        print('Simulator list timed out; retrying on this runner.', flush=True)
        listing = sim('list', 'devices', 'available', '-j')
    devices = json.loads(listing)
    return [device for group in devices['devices'].values() for device in group]

def boot(device):
    try:
        subprocess.run(['xcrun', 'simctl', 'bootstatus', device, '-b'], check=True, timeout=300)
    except subprocess.TimeoutExpired:
        if not any(item['udid'] == device and item['state'] == 'Booted' for item in available_devices()):
            raise
        print('Simulator is booted. Checking application readiness directly.', flush=True)

def capture_plan():
    if ongoing_only:
        return [('admin', 'light'), ('customer', 'light')]
    if scope == 'booking':
        return [(screen, 'light') for screen in ('home', 'guest-booking', 'booking', 'branches', 'mypage')] + [('booking', 'dark')]
    return [(screen, 'light') for screen in titles] + [(screen, 'dark') for screen in ('booking', 'mypage')]

available = available_devices()
target_device = os.environ.get('PM_CAPTURE_DEVICE', 'all')
selected = []
for kind, needle in ([('iphone', 'iPhone')] if ongoing_only else [('iphone', 'iPhone'), ('ipad', 'iPad Pro 13')]):
    if target_device in ('all', kind):
        selected.append((kind, next(device['udid'] for device in available if needle in device['name'])))
if not selected:
    raise ValueError('No simulator selected for capture')
if '--preboot' in sys.argv:
    kind, device = selected[0]
    print(f'Starting the {kind} simulator before compilation', flush=True)
    sim('boot', device)
    sys.exit(0)

subprocess.run(['swiftc', str(root / 'scripts/verify-native-screen.swift'), '-o', str(checker)], check=True, timeout=120)
results = []
for kind, device in selected:
    print(f'Booting {kind} simulator', flush=True)
    boot(device)
    sim('status_bar', device, 'override', '--time', '9:41', '--dataNetwork', 'wifi', '--wifiMode', 'active', '--wifiBars', '3', '--batteryState', 'charged', '--batteryLevel', '100')
    sim('install', device, str(app))
    for screen, appearance in capture_plan():
        print(f'Capturing {kind}: {screen} ({appearance})', flush=True)
        sim('ui', device, 'appearance', appearance)
        assert sim('ui', device, 'appearance').decode().strip().lower().endswith(appearance), 'System appearance not applied'
        capture_screen = 'guest-booking-entry' if screen == 'guest-booking' else screen
        name = kind + '-' + capture_screen + ('-dark' if appearance == 'dark' else '')
        log = output / (name + '.log')
        with log.open('wb') as handle:
            process = subprocess.Popen(['xcrun', 'simctl', 'launch', '--console', '--terminate-running-process', device, 'kr.promotors.app', '-PM_NATIVE_QA_SCREEN', screen], stdout=handle, stderr=subprocess.STDOUT)
            ready = False
            for _ in range(40):
                time.sleep(2)
                source = log.read_text(errors='replace')
                if 'PROMOTORS_NATIVE_QA_READY' in source:
                    ready = True
                    break
            if not ready:
                sim('io', device, 'screenshot', str(output / (kind + '-' + screen + '-failure.png')))
                process.terminate()
                raise RuntimeError('Native iOS app not ready: ' + kind + ' ' + screen + '\n' + source[-2000:])
            time.sleep(3)
            screenshot = output / (name + '.png')
            sim('io', device, 'screenshot', str(screenshot))
            expected = {'home': ['예약하기'], 'mypage': ['BMW 520d', '엔진오일 교환'], 'customer': ['BMW 520d', '엔진오일 교환'],
                        'login': ['회원가입', '아이디 기억하기', '자동로그인'], 'guest-booking': ['벤츠', 'BMW', '아우디'],
                        'admin-mypage': ['오늘 예약', '프로모터스 안산점'], 'branches': ['프로모터스 안산점'], 'work-detail': ['입고', '작업', '차량 상태를 점검'], 'branch-accounts': ['통합관리자 전용', '업체별 계정을 한곳에서']}.get(screen, [])
            subprocess.run([str(checker), str(screenshot), titles[screen], *expected], check=True, timeout=120)
            process.terminate()
        if '"operationalRequests":0' not in source.replace(' ', '').replace('\\"', '"'):
            raise RuntimeError('QA production-request check missing')
        if screen == 'admin':
            container = pathlib.Path(sim('get_app_container', device, 'kr.promotors.app', 'data').decode().strip())
            for presentation in ['lock', 'island']:
                rendered = container / 'Documents' / ('qa-activity-' + presentation + '.png')
                for _ in range(10):
                    if rendered.exists():
                        break
                    time.sleep(1)
                target = output / (kind + '-live-activity-' + presentation + '.png')
                shutil.copyfile(rendered, target)
                subprocess.run([str(checker), str(target), 'BMW 520d'], check=True)
            for phase in ['confirmed', 'visit', 'repair', 'completed']:
                for presentation in ['lock', 'island']:
                    rendered = container / 'Documents' / ('qa-customer-' + phase + '-' + presentation + '.png')
                    target = output / (kind + '-customer-' + phase + '-' + presentation + '.png')
                    shutil.copyfile(rendered, target)
                    subprocess.run([str(checker), str(target), '정비 진행'], check=True)
        results.append({'device': kind, 'screen': screen, 'systemAppearance': appearance, 'captureStage': 'entry' if screen == 'guest-booking' else 'screen', 'nativeQaReady': True, 'operationalRequests': 0})
    sim('ui', device, 'appearance', 'light')
    sim('shutdown', device)
(output / 'verification.json').write_text(json.dumps({'screens': results, 'guestBookingInteraction': 'not-tested', 'physicalPushDelivery': 'not-tested'}, indent=2), encoding='utf8')
print('Independent iOS app rendered. Screenshots require visual review; real push not tested.')
