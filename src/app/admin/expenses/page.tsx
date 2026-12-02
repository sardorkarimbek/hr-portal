'use client'

import { useEffect, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { createClient } from '@/lib/supabase/client'
import { Profile, TransportExpense } from '@/types'
import { Check, X } from 'lucide-react'

export default function AdminExpensesPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [expenses, setExpenses] = useState<(TransportExpense & { profiles: Profile })[]>([])
  const [filter, setFilter] = useState<'submitted' | 'approved' | 'all'>('submitted')
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => { loadData() }, [filter])

  const loadData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    setProfile(p)

    let query = supabase.from('transport_expenses').select('*, profiles(full_name)').order('expense_date', { ascending: false })
    if (filter !== 'all') query = query.eq('status', filter)
    const { data } = await query
    setExpenses(data ?? [])
    setLoading(false)
  }

  const updateStatus = async (id: string, status: 'approved' | 'rejected') => {
    await supabase.from('transport_expenses').update({ status, updated_at: new Date().toISOString() }).eq('id', id)
    loadData()
  }

  // Group by project
  const byProject = expenses.reduce((acc, exp) => {
    if (!acc[exp.project]) acc[exp.project] = 0
    acc[exp.project] += exp.amount
    return acc
  }, {} as Record<string, number>)

  const total = expenses.reduce((sum, e) => sum + e.amount, 0)

  if (loading || !profile) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>

  return (
    <AppLayout profile={profile}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">Транспортные расходы</h1>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card col-span-2">
            <p className="text-sm text-gray-500">Итого ({filter === 'submitted' ? 'на проверке' : filter === 'approved' ? 'одобрено' : 'все'})</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{total.toLocaleString('ru-RU')} UZS</p>
          </div>
        </div>

        {Object.keys(byProject).length > 0 && (
          <div className="card">
            <h2 className="font-semibold mb-4">По проектам</h2>
            <div className="space-y-3">
              {Object.entries(byProject).sort((a, b) => b[1] - a[1]).map(([proj, amount]) => {
                const pct = total > 0 ? (amount / total) * 100 : 0
                return (
                  <div key={proj}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium">{proj}</span>
                      <span className="text-gray-500">{amount.toLocaleString('ru-RU')} UZS</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex gap-2">
          {[{ k: 'submitted', l: 'На проверке' }, { k: 'approved', l: 'Одобренные' }, { k: 'all', l: 'Все' }].map(f => (
            <button key={f.k} onClick={() => setFilter(f.k as any)} className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${filter === f.k ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{f.l}</button>
          ))}
        </div>

        <div className="card">
          {expenses.length === 0 ? (
            <p className="text-center text-gray-500 py-8">Нет расходов</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left py-3 px-2 text-gray-500 font-medium">Сотрудник</th>
                    <th className="text-left py-3 px-2 text-gray-500 font-medium">Дата</th>
                    <th className="text-left py-3 px-2 text-gray-500 font-medium">Описание</th>
                    <th className="text-left py-3 px-2 text-gray-500 font-medium">Проект</th>
                    <th className="text-right py-3 px-2 text-gray-500 font-medium">Сумма</th>
                    <th className="text-center py-3 px-2 text-gray-500 font-medium">Статус</th>
                    {filter === 'submitted' && <th className="py-3 px-2" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-gray-50">
                      <td className="py-3 px-2 font-medium">{(exp as any).profiles?.full_name}</td>
                      <td className="py-3 px-2 text-gray-500">{exp.expense_date}</td>
                      <td className="py-3 px-2">{exp.description}</td>
                      <td className="py-3 px-2 text-gray-500">{exp.project}</td>
                      <td className="py-3 px-2 text-right font-mono">{exp.amount.toLocaleString('ru-RU')}</td>
                      <td className="py-3 px-2 text-center">
                        <span className={exp.status === 'submitted' ? 'badge-submitted' : exp.status === 'approved' ? 'badge-approved' : 'badge-rejected'}>
                          {exp.status === 'submitted' ? 'На проверке' : exp.status === 'approved' ? 'Одобрено' : 'Отклонено'}
                        </span>
                      </td>
                      {filter === 'submitted' && exp.status === 'submitted' && (
                        <td className="py-3 px-2">
                          <div className="flex gap-1">
                            <button onClick={() => updateStatus(exp.id, 'approved')} className="p-1.5 bg-green-100 text-green-700 rounded hover:bg-green-200"><Check size={14} /></button>
                            <button onClick={() => updateStatus(exp.id, 'rejected')} className="p-1.5 bg-red-100 text-red-700 rounded hover:bg-red-200"><X size={14} /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
