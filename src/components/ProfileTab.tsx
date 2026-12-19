import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import type { SavedPlace, UserProfile, VehicleType } from '../types/models';
import { buildExportBaseFilename } from '../domain/filename';

interface ProfileTabProps {
  profile: UserProfile;
  savedPlaces: SavedPlace[];
  monthScope: string;
  onSaveProfile: (updates: Omit<UserProfile, 'id' | 'updatedAt'>) => Promise<void>;
  onAddPlace: (label: string, address: string) => Promise<void>;
  onDeletePlace: (id: string) => Promise<void>;
  onAddClient: (client: string) => Promise<void>;
  onDeleteClient: (client: string) => Promise<void>;
  onAddPurpose: (purpose: string) => Promise<void>;
  onDeletePurpose: (purpose: string) => Promise<void>;
  onAddRoute: (route: string) => Promise<void>;
  onDeleteRoute: (route: string) => Promise<void>;
  onClearAllData: () => Promise<void>;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  profile,
  savedPlaces,
  monthScope,
  onSaveProfile,
  onAddPlace,
  onDeletePlace,
  onAddClient,
  onDeleteClient,
  onAddPurpose,
  onDeletePurpose,
  onAddRoute,
  onDeleteRoute,
  onClearAllData
}) => {
  const [employeeName, setEmployeeName] = useState(profile.employeeName);
  const [employeeId, setEmployeeId] = useState(profile.employeeId);
  const [department, setDepartment] = useState(profile.department);
  const [jobTitle, setJobTitle] = useState(profile.jobTitle);
  const [email, setEmail] = useState(profile.email);
  const [licensePlate, setLicensePlate] = useState(profile.licensePlate);
  const [defaultOriginAddress, setDefaultOriginAddress] = useState(profile.defaultOriginAddress);
  const [defaultVehicle, setDefaultVehicle] = useState<VehicleType>(profile.defaultVehicle);
  const [carRatePerKm, setCarRatePerKm] = useState(String(profile.carRatePerKm));
  const [scooterRatePerKm, setScooterRatePerKm] = useState(String(profile.scooterRatePerKm));

  const [newLabel, setNewLabel] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newClient, setNewClient] = useState('');
  const [newPurpose, setNewPurpose] = useState('');
  const [newRoute, setNewRoute] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setEmployeeName(profile.employeeName);
    setEmployeeId(profile.employeeId);
    setDepartment(profile.department);
    setJobTitle(profile.jobTitle);
    setEmail(profile.email);
    setLicensePlate(profile.licensePlate);
    setDefaultOriginAddress(profile.defaultOriginAddress);
    setDefaultVehicle(profile.defaultVehicle);
    setCarRatePerKm(String(profile.carRatePerKm));
    setScooterRatePerKm(String(profile.scooterRatePerKm));
  }, [profile]);

  const previewBaseName = buildExportBaseFilename(monthScope, {
    employeeName: employeeName.trim() || '業務人員',
    employeeId: employeeId.trim()
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const carRate = Math.max(0, Number(carRatePerKm) || 0);
    const scooterRate = Math.max(0, Number(scooterRatePerKm) || 0);
    await onSaveProfile({
      employeeName: employeeName.trim(),
      employeeId: employeeId.trim(),
      department: department.trim(),
      jobTitle: jobTitle.trim(),
      email: email.trim(),
      licensePlate: licensePlate.trim(),
      defaultOriginAddress: defaultOriginAddress.trim(),
      defaultVehicle,
      carRatePerKm: carRate,
      scooterRatePerKm: scooterRate,
      savedClients: profile.savedClients,
      savedPurposes: profile.savedPurposes,
      savedRoutes: profile.savedRoutes
    });
  };

  const handleAddPlace = async () => {
    if (!newAddress.trim()) return;
    await onAddPlace(newLabel.trim(), newAddress.trim());
    setNewLabel('');
    setNewAddress('');
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-8 space-y-8 min-w-0">
        <form onSubmit={handleSave} className="space-y-8">
          {/* Basic & Reimbursement Info */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 border-b border-[#EDEDEB]">
              <div>
                <h2 className="text-sm font-semibold text-[#37352F]">使用者基本與報帳資料</h2>
                <p className="text-xs text-[#787774] mt-0.5">
                  下載靜態網頁後填寫一次即可，將自動帶入所有匯出的 Word / Excel 表頭與檔名
                </p>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#787774]">
                僅存個人本機
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label htmlFor="prof-name" className="block font-medium text-[#787774] mb-1">
                  填報人姓名
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="例：陳小明"
                  className="notion-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="prof-empid" className="block font-medium text-[#787774] mb-1">
                  員工編號
                </label>
                <input
                  id="prof-empid"
                  type="text"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="例：EMP-2048"
                  className="notion-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="prof-dept" className="block font-medium text-[#787774] mb-1">
                  部門／單位
                </label>
                <input
                  id="prof-dept"
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="例：北區業務一部"
                  className="notion-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="prof-title" className="block font-medium text-[#787774] mb-1">
                  職稱
                </label>
                <input
                  id="prof-title"
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="例：資深業務專員"
                  className="notion-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="prof-email" className="block font-medium text-[#787774] mb-1">
                  聯絡 Email（選填）
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="例：alex.chen@company.com"
                  className="notion-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="prof-plate" className="block font-medium text-[#787774] mb-1">
                  車牌號碼（報帳核銷用）
                </label>
                <input
                  id="prof-plate"
                  type="text"
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  placeholder="例：ABC-1234"
                  className="notion-input w-full px-3 py-2"
                />
              </div>
            </div>
          </div>

          {/* Vehicle & Default Origin */}
          <div className="space-y-4">
            <div className="pb-2.5 border-b border-[#EDEDEB]">
              <h2 className="text-sm font-semibold text-[#37352F]">交通工具、補助費率與預設起點</h2>
              <p className="text-xs text-[#787774] mt-0.5">新增行程時自動帶入您的常用起點與交通工具費率</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label htmlFor="prof-origin" className="block font-medium text-[#787774] mb-1">
                  預設出發地點
                </label>
                <input
                  id="prof-origin"
                  type="text"
                  value={defaultOriginAddress}
                  onChange={(e) => setDefaultOriginAddress(e.target.value)}
                  placeholder="例：台北市信義區市府路1號（公司）"
                  className="notion-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="prof-vehicle" className="block font-medium text-[#787774] mb-1">
                  預設交通工具
                </label>
                <select
                  id="prof-vehicle"
                  value={defaultVehicle}
                  onChange={(e) => setDefaultVehicle(e.target.value as VehicleType)}
                  className="notion-input w-full px-3 py-2"
                >
                  <option value="car">汽車</option>
                  <option value="scooter">機車</option>
                </select>
              </div>
              <div>
                <label htmlFor="prof-car-rate" className="block font-medium text-[#787774] mb-1">
                  汽車油資補助費率（NT$ / km）
                </label>
                <input
                  id="prof-car-rate"
                  type="number"
                  min="0"
                  step="0.5"
                  value={carRatePerKm}
                  onChange={(e) => setCarRatePerKm(e.target.value)}
                  className="notion-input w-full px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="prof-scooter-rate" className="block font-medium text-[#787774] mb-1">
                  機車油資補助費率（NT$ / km）
                </label>
                <input
                  id="prof-scooter-rate"
                  type="number"
                  min="0"
                  step="0.5"
                  value={scooterRatePerKm}
                  onChange={(e) => setScooterRatePerKm(e.target.value)}
                  className="notion-input w-full px-3 py-2 tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="text-xs sm:text-sm font-medium px-5 py-2 rounded-md bg-[#2383E2] text-white hover:bg-[#1B6EC2] inline-flex items-center gap-1.5 transition"
              >
                <Save className="w-4 h-4" /> 儲存使用者資料至本機
              </button>
            </div>
          </div>
        </form>

        {/* Favorite Places Manager */}
        <div className="space-y-3.5">
          <div className="pb-2.5 border-b border-[#EDEDEB]">
            <h2 className="text-sm font-semibold text-[#37352F]">個人常用地點管理（可自由新增／刪除）</h2>
            <p className="text-xs text-[#787774] mt-0.5">將公司、常拜訪客戶存為常用地點，登記行程時一鍵帶入</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="簡稱（例：台中分公司）"
              aria-label="常用地點簡稱"
              className="notion-input sm:col-span-4 px-3 py-2"
            />
            <input
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="完整地址（例：台中市西屯區台灣大道三段99號）"
              aria-label="常用地點完整地址"
              className="notion-input sm:col-span-6 px-3 py-2"
            />
            <button
              type="button"
              onClick={() => void handleAddPlace()}
              className="sm:col-span-2 px-3 py-2 rounded-md bg-[#37352F] text-white font-medium hover:bg-[#22211D] inline-flex items-center justify-center gap-1 transition"
            >
              <Plus className="w-3.5 h-3.5" /> 新增
            </button>
          </div>

          {savedPlaces.length === 0 ? (
            <div className="text-xs text-[#9B9A97] py-4 text-center border border-dashed border-[#DFDFDC] rounded-lg">
              尚未建立常用地點，請於上方輸入新增
            </div>
          ) : (
            <div className="border-t border-b border-[#EDEDEB] divide-y divide-[#EDEDEB]">
              {savedPlaces.map((place) => (
                <div
                  key={place.id}
                  className="flex items-center justify-between gap-2 py-2.5 px-2 hover:bg-[#F7F7F5] rounded text-xs transition"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#37352F]">{place.label}</span>
                    <span className="text-[#787774] ml-2 break-all">{place.address}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeletePlace(place.id)}
                    aria-label={`刪除常用地點 ${place.label}`}
                    className="text-xs px-2 py-1 rounded text-[#787774] hover:text-[#EB5757] hover:bg-[#EB5757]/10 shrink-0 inline-flex items-center gap-1 transition"
                  >
                    <Trash2 className="w-3 h-3" /> 刪除
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Saved Clients & Purposes Manager */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="pb-2 border-b border-[#EDEDEB]">
              <h2 className="text-sm font-semibold text-[#37352F]">常用拜訪客戶管理</h2>
              <p className="text-xs text-[#787774] mt-0.5">新增後將出現在行程表單的客戶下拉與快捷標籤</p>
            </div>
            <div className="flex gap-2 text-xs">
              <input
                type="text"
                value={newClient}
                onChange={(e) => setNewClient(e.target.value)}
                placeholder="輸入常用客戶名稱"
                aria-label="新增常用客戶名稱"
                className="notion-input flex-1 px-2.5 py-2"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newClient.trim()) return;
                  await onAddClient(newClient.trim());
                  setNewClient('');
                }}
                className="px-3 py-2 rounded-md bg-[#37352F] text-white font-medium hover:bg-[#22211D] shrink-0 transition"
              >
                ＋ 新增客戶
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {profile.savedClients.length === 0 ? (
                <span className="text-xs text-[#9B9A97]">尚未新增常用客戶</span>
              ) : (
                profile.savedClients.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded bg-[#F1F1EF] text-[#37352F]"
                  >
                    {c}
                    <button
                      type="button"
                      onClick={() => void onDeleteClient(c)}
                      aria-label={`刪除常用客戶 ${c}`}
                      className="text-[#9B9A97] hover:text-[#EB5757]"
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="pb-2 border-b border-[#EDEDEB]">
              <h2 className="text-sm font-semibold text-[#37352F]">常用拜訪事由管理</h2>
              <p className="text-xs text-[#787774] mt-0.5">新增後將出現在行程表單的事由下拉與快捷標籤</p>
            </div>
            <div className="flex gap-2 text-xs">
              <input
                type="text"
                value={newPurpose}
                onChange={(e) => setNewPurpose(e.target.value)}
                placeholder="輸入常用事由（例：售後維護）"
                aria-label="新增常用事由"
                className="notion-input flex-1 px-2.5 py-2"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newPurpose.trim()) return;
                  await onAddPurpose(newPurpose.trim());
                  setNewPurpose('');
                }}
                className="px-3 py-2 rounded-md bg-[#37352F] text-white font-medium hover:bg-[#22211D] shrink-0 transition"
              >
                ＋ 新增事由
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {profile.savedPurposes.length === 0 ? (
                <span className="text-xs text-[#9B9A97]">尚未新增常用事由</span>
              ) : (
                profile.savedPurposes.map((p) => (
                  <span
                    key={p}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded bg-[#F1F1EF] text-[#37352F]"
                  >
                    {p}
                    <button
                      type="button"
                      onClick={() => void onDeletePurpose(p)}
                      aria-label={`刪除常用事由 ${p}`}
                      className="text-[#9B9A97] hover:text-[#EB5757]"
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="pb-2 border-b border-[#EDEDEB]">
              <h2 className="text-sm font-semibold text-[#37352F]">常用行駛路線管理</h2>
              <p className="text-xs text-[#787774] mt-0.5">新增後將出現在步驟 2 主要行駛路線的下拉與快捷標籤</p>
            </div>
            <div className="flex gap-2 text-xs">
              <input
                type="text"
                value={newRoute}
                onChange={(e) => setNewRoute(e.target.value)}
                placeholder="輸入常用路線（例：五楊高架、台64線）"
                aria-label="新增常用路線"
                className="notion-input flex-1 px-2.5 py-2"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newRoute.trim()) return;
                  await onAddRoute(newRoute.trim());
                  setNewRoute('');
                }}
                className="px-3 py-2 rounded-md bg-[#37352F] text-white font-medium hover:bg-[#22211D] shrink-0 transition"
              >
                ＋ 新增路線
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {profile.savedRoutes.length === 0 ? (
                <span className="text-xs text-[#9B9A97]">尚未新增常用路線</span>
              ) : (
                profile.savedRoutes.map((r) => (
                  <span
                    key={r}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded bg-[#F1F1EF] text-[#37352F]"
                  >
                    {r}
                    <button
                      type="button"
                      onClick={() => void onDeleteRoute(r)}
                      aria-label={`刪除常用路線 ${r}`}
                      className="text-[#9B9A97] hover:text-[#EB5757]"
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Live Preview & Reset */}
      <div className="lg:col-span-4 lg:pl-7 lg:border-l lg:border-[#EDEDEB] space-y-6 min-w-0">
        <div className="space-y-3.5">
          <h3 className="text-sm font-semibold text-[#37352F]">報表抬頭與匯出檔名即時預覽</h3>
          <div className="rounded-lg bg-[#F7F7F5] border border-[#EDEDEB] p-3.5 space-y-2 text-xs">
            <div className="text-[#787774]">匯出 Excel 檔名：</div>
            <div className="font-mono font-semibold break-all text-[#37352F]">{previewBaseName}.xlsx</div>
            <div className="text-[#787774] pt-1">匯出 Word 檔名：</div>
            <div className="font-mono font-semibold break-all text-[#37352F]">{previewBaseName}.docx</div>
          </div>
          <div className="rounded-lg bg-[#F7F7F5] border border-[#EDEDEB] p-3.5 space-y-1.5 text-xs">
            <div className="font-semibold pb-1.5 border-b border-[#E5E4E0] text-[#37352F]">Word / Excel 文件表頭預覽</div>
            <div>
              <span className="text-[#787774]">填報人：</span>
              {employeeName || '未填寫'}
              {employeeId ? `（${employeeId}）` : ''}
            </div>
            <div>
              <span className="text-[#787774]">單位職稱：</span>
              {[department, jobTitle].filter(Boolean).join(' · ') || '—'}
            </div>
            <div>
              <span className="text-[#787774]">聯絡信箱：</span>
              {email || '—'}
            </div>
            <div>
              <span className="text-[#787774]">申報車牌：</span>
              {licensePlate || '—'}
            </div>
            <div>
              <span className="text-[#787774]">補助費率：</span>
              汽車 NT$ {Number(carRatePerKm) || 0}/km · 機車 NT$ {Number(scooterRatePerKm) || 0}/km
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[#EB5757]/30 bg-white p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-[#EB5757]">清除個人本機資料</h3>
          <p className="text-xs text-[#787774] leading-relaxed">
            若要將電腦交接給其他同事，建議先至匯出分頁下載 JSON 備份，再清除本機儲存資料。
          </p>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="text-xs px-3 py-1.5 rounded-md border border-[#EB5757]/40 text-[#EB5757] hover:bg-[#EB5757]/10 transition"
            >
              清空本機所有紀錄與設定
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setConfirmClear(false);
                  await onClearAllData();
                }}
                className="text-xs px-3 py-1.5 rounded-md bg-[#EB5757] text-white hover:opacity-90"
              >
                確認全部清除
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="notion-ghost-btn text-xs px-3 py-1.5 border border-[#E9E9E7] text-[#37352F]"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
