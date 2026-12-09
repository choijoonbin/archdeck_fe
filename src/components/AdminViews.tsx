import React, { useState, useEffect } from "react";
import { request } from "../services/apiClient";
export { ContentStudio as Studio } from "./studio/ContentStudio";
export { InsightsView as Insights } from "./insights/InsightsView";
export { ResearchView as Research } from "./research/ResearchView";
function useList(path: string) {
  const [items, set] = useState<any[]>([]),
    [error, err] = useState("");
  const refresh = async () => {
    try {
      const data = await request(path);
      set(Array.isArray(data) ? data : []);
      err("");
    } catch (e) {
      err((e as Error).message);
    }
  };
  useEffect(() => {
    refresh();
  }, [path]);
  return { items, error, refresh };
}
export function Users() {
  const { items, error, refresh } = useList("/admin/users");
  const [message, setMessage] = useState("");
  const [resetUser, setResetUser] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [form, set] = useState({
    username: "",
    displayName: "",
    password: "",
    role: "READER",
  });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await request("/admin/users", {
        method: "POST",
        body: JSON.stringify(form),
      });
      set({ ...form, password: "", username: "", displayName: "" });
      setMessage("계정을 생성했습니다. 첫 로그인 시 비밀번호를 변경합니다.");
      refresh();
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  const update = async (id: string, body: any) => {
    try {
      await request("/admin/users/" + id, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      refresh();
      setMessage("변경했습니다.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  return (
    <section>
      <div className="page-title">
        <span className="eyebrow">ADMINISTRATION</span>
        <h1>계정 관리</h1>
        <p>사내 열람 계정과 관리자 권한을 관리합니다.</p>
      </div>
      <p role="status">{message || error}</p>
      <form className="surface form-grid" onSubmit={submit}>
        <h2>계정 추가</h2>
        {[
          ["username", "아이디"],
          ["displayName", "표시 이름"],
          ["password", "초기 비밀번호"],
        ].map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              required
              type={key === "password" ? "password" : "text"}
              value={form[key]}
              minLength={key === "password" ? 15 : undefined}
              autoComplete={key === "password" ? "new-password" : "off"}
              onChange={(e) => set({ ...form, [key]: e.target.value })}
            />
          </label>
        ))}
        <label>
          권한
          <select
            value={form.role}
            onChange={(e) => set({ ...form, role: e.target.value })}
          >
            <option>READER</option>
            <option>ADMIN</option>
          </select>
        </label>
        <button className="primary-button">계정 만들기</button>
      </form>
      {resetUser && (
        <form
          className="surface form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            await update(resetUser, { password: resetPassword });
            setResetUser("");
            setResetPassword("");
          }}
        >
          <h2>초기 비밀번호 재설정</h2>
          <label>
            새 초기 비밀번호
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={15}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
            />
          </label>
          <div className="toolbar">
            <button className="primary-button">재설정</button>
            <button
              type="button"
              onClick={() => {
                setResetUser("");
                setResetPassword("");
              }}
            >
              취소
            </button>
          </div>
        </form>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>이름 / 아이디</th>
              <th>권한</th>
              <th>사용 상태</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id}>
                <td>
                  {u.displayName}
                  <small>{u.username}</small>
                </td>
                <td>
                  <select
                    aria-label={u.username + " 권한"}
                    value={u.role}
                    onChange={(e) => update(u.id, { role: e.target.value })}
                  >
                    <option>READER</option>
                    <option>ADMIN</option>
                  </select>
                </td>
                <td>{u.enabled ? "사용 중" : "중지"}</td>
                <td>
                  <button onClick={() => update(u.id, { enabled: !u.enabled })}>
                    {u.enabled ? "사용 중지" : "활성화"}
                  </button>
                  <button
                    onClick={() => {
                      setResetUser(u.id);
                      setResetPassword("");
                    }}
                  >
                    비밀번호 초기화
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
