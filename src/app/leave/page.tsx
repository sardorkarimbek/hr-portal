'use client'

import { useEffect, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { createClient } from '@/lib/supabase/client'
import { Profile, LeaveBalance, LeaveRequest } from '@/types'
import { Calendar, Plus } from 'lucide-react'

export default function LeavePage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [balance, setBalance] = useState<LeaveBalance | null>(null)
  const [requests, setRequests] = useState<LeaveRequest[]>([])
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ type: 'vacation', start_date: '', end_date: '', note: '' })
  const supabase = createClient()

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const [{ data: p }, { data: b }, { data: r }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('leave_balances').select('*').eq('user_id', user.id).eq('year', new Date().getFullYear()).single(),
      supabase.from('leave_requests').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    ])
    setProfile(p)
    setBalance(b)
    setRequests(r ?? [])
    setLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { error } = await supabase.from('leave_requests').insert({
      user_id: user.id,
      type: form.type,
      start_date: form.start_date,
      end_date: form.end_date,
      note: form.note || null,
    })

    if (!error) {
      setForm({ type: 'vacation', start_date: '', end_date: '', note: '' })
      setShowForm(false)
      loadData()
    }
    setSubmitting(false)
  }

  const BalanceBar = ({ label, used, total, color }: { label: string, used: number, total: number, color: string }) => {
    const pct = total > 0 ? Math.min((used / total) * 100, 100) : 0
    return (
      <div>
        <div className="flex justify-between text-sm mb-1">
          <span className="font-medium text-gray-700">{label}</span>
          <span className="text-gray-500">{total - used} из {total} дней осталось</span>
        </div>
        <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
          <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    )
  }

  if (loading || !profile) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>

  const statusLabel = (s: string) => ({ pending: 'На рассмотрении', approved: 'Одобрено', rejected: 'Отклонено' }[s] || s)
  const statusClass = (s: string) => ({ pending: 'badge-pending', approved: 'badge-approved', rejected: 'badge-rejected' }[s] || 'badge-pending')

  return (
    <AppLayout profile={profile}>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Отпуск и больничный</h1>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary flex items-center gap-2">
            <Plus size={16} />
            Новый запрос
          </button>
        </div>

        <div className="card space-y-4">
          <h2 className="font-semibold text-gray-900">Баланс дней</h2>
          {balance ? (
            <>
              <BalanceBar label="Отпуск" used={balance.vacation_used} total={balance.vacation_total} color="bg-blue-500" />
              <BalanceBar label="Больничный" used={balance.sick_used} total={balance.sick_total} color="bg-green-500" />
            </>
          ) : (
            <p className="text-gray-500 text-sm">Данные недоступны</p>
          )}
        </div>

        {showForm && (
          <div className="card">
            <h2 className="font-semibold text-gray-900 mb-4">Новый запрос</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="form-label">Тип</label>
                <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="form-input">
                  <option value="vacation">Отпуск</option>
                  <option value="sick">Больничный</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Дата начала</label>
                  <input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} className="form-input" required />
                </div>
                <div>
                  <label className="form-label">Дата окончания</label>
                  <input type="date" value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} className="form-input" required min={form.start_date} />
                </div>
              </div>
              <div>
                <label className="form-label">Комментарий (необязательно)</label>
                <textarea value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} className="form-input" rows={3} />
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={submitting} className="btn-primary">{submitting ? 'Отправка...' : 'Отправить'}</button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Отмена</button>
              </div>
            </form>
          </div>
        )}

        <div className="card">
          <h2 className="font-semibold text-gray-900 mb-4">История запросов</h2>
          {requests.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Calendar size={40} className="mx-auto mb-2 text-gray-300" />
              <p>Запросов пока нет</p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <div key={req.id} className="flex items-start justify-between p-4 border border-gray-100 rounded-lg hover:bg-gray-50">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{req.type === 'vacation' ? 'Отпуск' : 'Больничный'}</span>
                      <span className={statusClass(req.status)}>{statusLabel(req.status)}</span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{req.start_date} — {req.end_date} · {req.days_count} дн.</p>
                    {req.note && <p className="text-xs text-gray-400 mt-1">{req.note}</p>}
                    {req.admin_note && <p className="text-xs text-blue-600 mt-1">Ответ: {req.admin_note}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
