import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/App';
import { MileLogDatabase, upsertTrip } from '../../src/db/database';
import { makeTestTrip, SAMPLE_PNG_DATA_URL } from '../helpers/samplePng';

function createFreshTestDb(suffix: string): MileLogDatabase {
  return new MileLogDatabase(`MileLogTest_${suffix}_${Date.now()}_${Math.random().toString(36).slice(2)}`);
}

afterEach(() => {
  cleanup();
});

describe('App UI + IndexedDB Integration Tests (IT-01 ~ IT-04)', () => {
  it('IT-01: saves user profile to IndexedDB and updates header, export filenames, Word header, and KPI allowance', async () => {
    const testDb = createFreshTestDb('it01');
    await upsertTrip(
      makeTestTrip({ tripId: 't_rate', distanceKm: 10, vehicleType: 'car', date: '2026-12-19', monthKey: '2026-12' }),
      testDb
    );

    const user = userEvent.setup();
    render(<App database={testDb} />);

    await screen.findByText('MileLog 業務里程紀錄');
    await user.click(screen.getByRole('tab', { name: /使用者資料/ }));

    const nameInput = screen.getByLabelText('填報人姓名');
    const empIdInput = screen.getByLabelText('員工編號');
    const deptInput = screen.getByLabelText('部門／單位');
    const plateInput = screen.getByLabelText('車牌號碼（報帳核銷用）');
    const carRateInput = screen.getByLabelText('汽車油資補助費率（NT$ / km）');

    await user.clear(nameInput);
    await user.type(nameInput, '林佳穎');
    await user.clear(empIdInput);
    await user.type(empIdInput, 'EMP-9001');
    await user.clear(deptInput);
    await user.type(deptInput, '中區業務二部');
    await user.clear(plateInput);
    await user.type(plateInput, 'XYZ-5678');
    await user.clear(carRateInput);
    await user.type(carRateInput, '8');

    await user.click(screen.getByRole('button', { name: /儲存使用者資料至本機/ }));

    await waitFor(() => {
      expect(screen.getByTestId('header-user-subtitle').textContent).toContain('林佳穎 (EMP-9001)');
      expect(screen.getByTestId('header-user-subtitle').textContent).toContain('XYZ-5678');
      expect(screen.getByTestId('kpi-allowance').textContent).toBe('80');
    });

    // Switch to export tab and verify filename & Word header
    await user.click(screen.getByRole('tab', { name: /本機匯出/ }));
    expect(screen.getByTestId('excel-filename').textContent).toContain('林佳穎_EMP-9001_交通里程紀錄.xlsx');

    await user.click(screen.getByRole('button', { name: 'Word 預覽' }));
    expect(screen.getByTestId('word-author-meta').textContent).toContain('林佳穎 (EMP-9001)');
    expect(screen.getByTestId('word-author-meta').textContent).toContain('XYZ-5678');

    // Verify actually persisted in IndexedDB
    const storedProfile = await testDb.profile.get('default');
    expect(storedProfile?.employeeName).toBe('林佳穎');
    expect(storedProfile?.carRatePerKm).toBe(8);
    await testDb.delete();
  });

  it('IT-02: manages favorite places bidirectionally between Profile page and Trip Form quick chips', async () => {
    const testDb = createFreshTestDb('it02');
    const user = userEvent.setup();
    render(<App database={testDb} />);

    await screen.findByText('MileLog 業務里程紀錄');
    await user.click(screen.getByRole('tab', { name: /使用者資料/ }));

    await user.type(screen.getByLabelText('常用地點簡稱'), '台中分公司');
    await user.type(screen.getByLabelText('常用地點完整地址'), '台中市西屯區台灣大道三段99號');
    await user.click(screen.getByRole('button', { name: /新增$/ }));

    await screen.findByText('台中分公司');

    // Return to Trip Form and click quick chip for destination
    await user.click(screen.getByRole('tab', { name: /新增行程/ }));
    const destChips = screen.getByLabelText('終點常用地點快捷');
    const chipBtn = Array.from(destChips.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('台中分公司')
    );
    expect(chipBtn).toBeDefined();
    await user.click(chipBtn!);
    expect((screen.getByLabelText(/終點（抵達地點）/) as HTMLInputElement).value).toContain('台中市西屯區台灣大道三段99號');

    // Type a new origin and save as favorite from Trip Form
    const originInput = screen.getByLabelText(/起點（出發地點）/);
    await user.clear(originInput);
    await user.type(originInput, '台北市信義區松仁路100號（信義辦公室）');
    const saveFavButtons = screen.getAllByRole('button', { name: /存為常用地點/ });
    await user.click(saveFavButtons[0]);

    // Check in Profile page and then delete
    await user.click(screen.getByRole('tab', { name: /使用者資料/ }));
    await screen.findByText('信義辦公室');

    await user.click(screen.getByLabelText('刪除常用地點 台中分公司'));
    await waitFor(() => {
      expect(screen.queryByText('台中分公司')).not.toBeInTheDocument();
    });

    await testDb.delete();
  });

  it('IT-03: creates trip with origin/dest swap and pasted screenshot, persisting across app remount', async () => {
    const testDb = createFreshTestDb('it03');
    const user = userEvent.setup();
    const { unmount } = render(<App database={testDb} />);

    await screen.findByText('MileLog 業務里程紀錄');

    const originInput = screen.getByLabelText(/起點（出發地點）/);
    const destInput = screen.getByLabelText(/終點（抵達地點）/);
    await user.clear(originInput);
    await user.type(originInput, '台北市信義區市府路1號');
    await user.clear(destInput);
    await user.type(destInput, '新北市板橋區縣民大道二段7號');

    // Swap origin and destination
    await user.click(screen.getByRole('button', { name: /互換起終點/ }));
    expect((originInput as HTMLInputElement).value).toBe('新北市板橋區縣民大道二段7號');
    expect((destInput as HTMLInputElement).value).toBe('台北市信義區市府路1號');

    await user.type(screen.getByLabelText(/導航里程/), '15.2');
    await user.click(screen.getByRole('button', { name: '國道一號' }));
    expect((screen.getByLabelText(/主要行駛路線/) as HTMLInputElement).value).toBe('國道一號');
    await user.type(screen.getByLabelText(/拜訪客戶名稱/), '宏遠科技');
    await user.click(screen.getByRole('button', { name: /存為常用客戶/ }));
    await user.click(screen.getByRole('button', { name: '合約簽署' }));
    expect((screen.getByLabelText(/拜訪事由/) as HTMLInputElement).value).toBe('合約簽署');

    // Upload a valid PNG file as screenshot
    const pngBase64 = SAMPLE_PNG_DATA_URL.split(',')[1];
    const pngFile = new File([Uint8Array.from(atob(pngBase64), (c) => c.charCodeAt(0))], 'route.png', {
      type: 'image/png'
    });
    const fileInput = screen.getByLabelText('上傳地圖截圖');
    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    await screen.findByAltText('Google 地圖路線截圖預覽');

    await user.click(screen.getByRole('button', { name: /儲存此筆行程至本機紀錄/ }));

    await waitFor(() => {
      expect(screen.getByTestId('kpi-trips').textContent).toBe('1');
      expect(screen.getByTestId('kpi-distance').textContent).toBe('15.2');
    });

    // Simulate closing and reopening browser tab by unmounting and remounting App with same DB
    unmount();
    render(<App database={testDb} />);

    await waitFor(() => {
      expect(screen.getByTestId('kpi-trips').textContent).toBe('1');
      expect(screen.getByTestId('kpi-distance').textContent).toBe('15.2');
    });

    await user.click(screen.getByRole('tab', { name: /本機行程紀錄/ }));
    expect(screen.getByText('宏遠科技')).toBeInTheDocument();
    expect(screen.getByAltText('路線截圖縮圖')).toBeInTheDocument();

    await testDb.delete();
  });

  it('IT-03b: creates multi-stop round-trip (A -> B -> C -> D -> A), builds waypoints URL, searches by waypoint, and reloads on edit', async () => {
    const testDb = createFreshTestDb('it03b');
    const user = userEvent.setup();
    render(<App database={testDb} />);

    await screen.findByText('MileLog 業務里程紀錄');

    const originInput = screen.getByLabelText(/起點（出發地點）/);
    await user.clear(originInput);
    await user.type(originInput, '台北總公司A');

    // Add 3 intermediate waypoints B, C, D
    const addWpBtn = screen.getByRole('button', { name: /新增中途停靠點/ });
    await user.click(addWpBtn);
    await user.click(addWpBtn);
    await user.click(addWpBtn);

    await user.type(screen.getByLabelText(/中途停靠點 1/), '客戶B');
    await user.type(screen.getByLabelText(/中途停靠點 2/), '客戶D');
    await user.type(screen.getByLabelText(/中途停靠點 3/), '客戶C');

    // Reorder waypoint 3 ("客戶C") up to position 2 -> A -> B -> C -> D -> A
    await user.click(screen.getByLabelText('上移中途點 3'));

    // Click "同起點" to set destination = origin (A)
    await user.click(screen.getByRole('button', { name: /同起點/ }));
    expect((screen.getByLabelText(/終點（抵達地點）/) as HTMLInputElement).value).toBe('台北總公司A');

    // Verify multi-stop preview and Google Maps link with waypoints=B|C|D and origin=destination=A
    expect(screen.getByTestId('multistop-preview').textContent).toContain(
      '台北總公司A → 客戶B → 客戶C → 客戶D → 台北總公司A'
    );
    const mapsLink = screen.getByRole('link', { name: /在原版 Google 地圖開啟導航路線/ });
    const mapsUrl = new URL(mapsLink.getAttribute('href')!);
    expect(mapsUrl.searchParams.get('origin')).toBe('台北總公司A');
    expect(mapsUrl.searchParams.get('destination')).toBe('台北總公司A');
    expect(mapsUrl.searchParams.get('waypoints')).toBe('客戶B|客戶C|客戶D');

    await user.type(screen.getByLabelText(/導航里程/), '38.5');
    await user.click(screen.getByRole('button', { name: /儲存此筆行程至本機紀錄/ }));

    await waitFor(() => {
      expect(screen.getByTestId('kpi-distance').textContent).toBe('38.5');
    });

    // Verify in History tab & keyword search by intermediate waypoint "客戶C"
    await user.click(screen.getByRole('tab', { name: /本機行程紀錄/ }));
    await user.type(screen.getByLabelText('搜尋行程紀錄'), '客戶C');
    const routeRow = screen.getByText('台北總公司A → 客戶B → 客戶C → 客戶D → 台北總公司A');
    expect(routeRow).toBeInTheDocument();
    expect(screen.getByText(/含 3 中途點 · 返原點/)).toBeInTheDocument();

    // Open detail modal, verify waypoints list, and click Edit to reload waypoints into form
    await user.click(routeRow);
    await screen.findByRole('dialog');
    expect(screen.getByText('中途停靠點：')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /編輯紀錄/ }));

    expect((screen.getByLabelText(/中途停靠點 1/) as HTMLInputElement).value).toBe('客戶B');
    expect((screen.getByLabelText(/中途停靠點 2/) as HTMLInputElement).value).toBe('客戶C');
    expect((screen.getByLabelText(/中途停靠點 3/) as HTMLInputElement).value).toBe('客戶D');
    expect((screen.getByLabelText(/終點（抵達地點）/) as HTMLInputElement).value).toBe('台北總公司A');

    await testDb.delete();
  });

  it('IT-04: filters history by month & keyword, deletes a trip, and updates KPI totals immediately', async () => {
    const testDb = createFreshTestDb('it04');
    await upsertTrip(
      makeTestTrip({ tripId: 'm1', date: '2026-12-18', monthKey: '2026-12', clientName: '宏遠科技', distanceKm: 12.0 }),
      testDb
    );
    await upsertTrip(
      makeTestTrip({ tripId: 'm2', date: '2026-12-12', monthKey: '2026-12', clientName: '智聯系統', distanceKm: 8.5 }),
      testDb
    );
    await upsertTrip(
      makeTestTrip({ tripId: 'm3', date: '2026-11-20', monthKey: '2026-11', clientName: '十一月客戶', distanceKm: 30.0 }),
      testDb
    );

    const user = userEvent.setup();
    render(<App database={testDb} />);

    await screen.findByText('MileLog 業務里程紀錄');
    expect(screen.getByTestId('kpi-trips').textContent).toBe('2');
    expect(screen.getByTestId('kpi-distance').textContent).toBe('20.5');

    await user.click(screen.getByRole('tab', { name: /本機行程紀錄/ }));
    const searchInput = screen.getByLabelText('搜尋行程紀錄');
    await user.type(searchInput, '智聯');

    expect(screen.getByText('智聯系統')).toBeInTheDocument();
    expect(screen.queryByText('宏遠科技')).not.toBeInTheDocument();

    // Open detail modal and delete trip
    await user.click(screen.getByText('智聯系統'));
    await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: /刪除此筆紀錄/ }));

    await waitFor(() => {
      expect(screen.getByTestId('kpi-trips').textContent).toBe('1');
      expect(screen.getByTestId('kpi-distance').textContent).toBe('12.0');
    });

    // Switch to whole-year 2026 and verify both December and November 2026 trips are included
    await user.clear(searchInput);
    await user.selectOptions(screen.getByLabelText('選擇統計月份'), '2026');
    await waitFor(() => {
      expect(screen.getByTestId('kpi-trips').textContent).toBe('2');
      expect(screen.getByTestId('kpi-distance').textContent).toBe('42.0');
    });

    // Verify Export tab reflects whole-year filename & period label
    await user.click(screen.getByRole('tab', { name: /本機匯出/ }));
    expect(screen.getByTestId('excel-filename').textContent).toContain('2026年_');
    expect(screen.getByText(/彙整目前區間（2026 年整年）/)).toBeInTheDocument();

    // Switch to all months as well
    await user.selectOptions(screen.getByLabelText('選擇統計月份'), 'all');
    await waitFor(() => {
      expect(screen.getByTestId('kpi-trips').textContent).toBe('2');
      expect(screen.getByTestId('kpi-distance').textContent).toBe('42.0');
    });

    await testDb.delete();
  });

  it('IT-04b: sorts and filters History list by mileage, vehicle type, and advanced origin/mileage range', async () => {
    const testDb = createFreshTestDb('it04b');
    await upsertTrip(
      makeTestTrip({ tripId: 's1', date: '2026-12-18', origin: '台北總公司', destination: '板橋', clientName: '客戶甲', distanceKm: 12.0, vehicleType: 'car' }),
      testDb
    );
    await upsertTrip(
      makeTestTrip({ tripId: 's2', date: '2026-12-17', origin: '內湖園區', destination: '南港', clientName: '客戶乙', distanceKm: 5.5, vehicleType: 'scooter' }),
      testDb
    );
    await upsertTrip(
      makeTestTrip({ tripId: 's3', date: '2026-12-16', origin: '台北總公司', destination: '林口', clientName: '客戶丙', distanceKm: 26.0, vehicleType: 'car' }),
      testDb
    );

    const user = userEvent.setup();
    render(<App database={testDb} />);
    await screen.findByText('MileLog 業務里程紀錄');
    await user.click(screen.getByRole('tab', { name: /本機行程紀錄/ }));

    // Sort by mileage descending -> 26.0, 12.0, 5.5
    await user.selectOptions(screen.getByLabelText('排序依據'), 'distanceKm');
    const getOrder = () =>
      Array.from(screen.getByTestId('history-trip-list').querySelectorAll('[role="button"]')).map(
        (el) => el.textContent || ''
      );
    expect(getOrder()[0]).toContain('客戶丙');
    expect(getOrder()[2]).toContain('客戶乙');

    // Toggle to ascending -> 5.5 first
    await user.click(screen.getByLabelText('切換排序方向'));
    expect(getOrder()[0]).toContain('客戶乙');

    // Filter by scooter only
    await user.selectOptions(screen.getByLabelText('篩選交通方式'), 'scooter');
    expect(getOrder()).toHaveLength(1);
    expect(getOrder()[0]).toContain('客戶乙');

    // Reset and use advanced filter (origin + minKm)
    await user.click(screen.getByRole('button', { name: /重設篩選/ }));
    await user.click(screen.getByRole('button', { name: /進階篩選/ }));
    await user.type(screen.getByLabelText('起點包含'), '總公司');
    await user.type(screen.getByLabelText('最小里程 (km)'), '20');
    expect(getOrder()).toHaveLength(1);
    expect(getOrder()[0]).toContain('客戶丙');

    await testDb.delete();
  });

  it('IT-04c: switches between Notion, Animal Crossing (動森), and Arc themes and persists selection', async () => {
    window.localStorage.removeItem('milelog_ui_theme');
    const testDb = createFreshTestDb('it04c');
    const user = userEvent.setup();
    const { unmount } = render(<App database={testDb} />);

    await screen.findByText('MileLog 業務里程紀錄');
    expect(document.documentElement.dataset.theme).toBe('notion');

    const acnhBtn = screen.getByRole('button', { name: /動森/ });
    await user.click(acnhBtn);
    expect(document.documentElement.dataset.theme).toBe('acnh');
    expect(acnhBtn).toHaveAttribute('aria-pressed', 'true');

    const arcBtn = screen.getByRole('button', { name: /Arc/ });
    await user.click(arcBtn);
    expect(document.documentElement.dataset.theme).toBe('arc');
    expect(arcBtn).toHaveAttribute('aria-pressed', 'true');

    // Persists across remount
    unmount();
    render(<App database={testDb} />);
    await screen.findByText('MileLog 業務里程紀錄');
    expect(document.documentElement.dataset.theme).toBe('arc');

    // Switch back to Notion
    await user.click(screen.getByRole('button', { name: /Notion/ }));
    expect(document.documentElement.dataset.theme).toBe('notion');
    await testDb.delete();
  });
});
