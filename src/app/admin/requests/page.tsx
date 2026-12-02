'use client'

import { useEffect, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { createClient } from '@/lib/supabase/client'
import { Profile, LeaveRequest } from '@/types'
import { ClipboardList, Check, X } from 'lucide-react'

type Filter = 'pending' | 'approved' | 'rejected' | 'all'

export default function AdminRequestsPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [requests, setRequests] = useState<LeaveRequest[]>([])
  const [filter, setFilter] = useState<Filter>('pending')
  const [loading, setLoading] = useState(true)
  const [adminNote, setAdminNote] = useState<Record<string, string>>({})
  const supabase = createClient()

  useEffect(() => { loadData() }, [filter])

  const loadData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    setProfile(p)

    let query = supabase.from('leave_requests').select('*, profiles(full_name, email)').order('created_at', { ascending: false })
    if (filter !== 'all') query = query.eq('status', filter)
    const { data } = await query
    setRequests(data ?? [])
    setLoading(false)
  }

  const updateStatus = async (id: string, status: 'approved' | 'rejected') => {
    const { error } = await supabase.from('leave_requests').update({
      status,
      admin_note: adminNote[id] || null,
      updated_at: new Date().toISOString(),
    }).eq('id', id)
    if (!error) {
      setAdminNote(prev => { const n = { ...prev }; delete n[id]; return n })
      loadData()
    }
  }

  const filters: { key: Filter, label: string }[] = [
    { key: 'pending', label: 'Ожидающие' },
    { key: 'approved', label: 'Одобренные' },
    { key: 'rejected', label: 'Отклонённые' },
    { key: 'all', label: 'Все' },
  ]

  if (loading || !profile) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>

  return (
    <AppLayout profile={profile}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">Запросы на отпуск</h1>

        <div className="flex gap-2">
          {filters.map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)} className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${filter === f.key ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              {f.label}
            </button>
          ))}
        </div>

        <div className="card">
          {requests.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <ClipboardList size={40} className="mx-auto mb-2 text-gray-300" />
              <p>Нет запросов</p>
            </div>
          ) : (
            <div className="space-y-4">
              {requests.map((req) => (
                <div key={req.id} className="border border-gray-100 rounded-xl p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{(req as any).profiles?.full_name}</span>
                        <span className={req.status === 'pending' ? 'badge-pending' : req.status === 'approved' ? 'badge-approved' : 'badge-rejected'}>
                          {req.status === 'pending' ? 'На рассмотрении' : req.status === 'approved' ? 'Одобрено' : 'Отклонено'}
                        </span>
                        <span className="text-xs text-gray-400">{req.type === 'vacation' ? 'Отпуск' : 'Больничный'}</span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{req.start_date} — {req.end_date} · {req.days_count} дн.</p>
                      {req.note && <p className="text-sm text-gray-500 mt-1 italic">«{req.note}»</p>}
                    </div>
                  </div>

                  {req.status === 'pending' && (
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <input
                        type="text"
                        placeholder="Комментарий (необязательно)"
                        value={adminNote[req.id] || ''}
                        onChange={e => setAdminNote(prev => ({ ...prev, [req.id]: e.target.value }))}
                        className="form-input mb-3"
                      />
                      <div className="flex gap-2">
                        <button onClick={() => updateStatus(req.id, 'approved')} className="btn-primary flex items-center gap-1">
                          <Check size={14} /> Одобрить
                        </button>
                        <button onClick={() => updateStatus(req.id, 'rejected')} className="btn-danger flex items-center gap-1">
                          <X size={14} /> Отклонить
                        </button>
                      </div>
                    </div>
                  )}
                  {req.admin_note && <p className="text-xs text-blue-600 mt-2">Ваш ответ: {req.admin_note}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
