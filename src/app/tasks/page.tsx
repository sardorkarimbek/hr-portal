'use client'

import { useEffect, useState } from 'react'
import AppLayout from '@/components/layout/AppLayout'
import { createClient } from '@/lib/supabase/client'
import { Profile, MonthlyGoal } from '@/types'
import { Target, CheckCircle2, Circle } from 'lucide-react'

const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь']

export default function TasksPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [goals, setGoals] = useState<MonthlyGoal[]>([])
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year] = useState(new Date().getFullYear())
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => { loadData() }, [month])

  const loadData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const [{ data: p }, { data: g }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('monthly_goals').select('*').eq('user_id', user.id).eq('month', month).eq('year', year).order('created_at'),
    ])
    setProfile(p)
    setGoals(g ?? [])
    setLoading(false)
  }

  const toggleGoal = async (goal: MonthlyGoal) => {
    const { error } = await supabase.from('monthly_goals').update({
      is_done: !goal.is_done,
      done_at: !goal.is_done ? new Date().toISOString() : null,
    }).eq('id', goal.id)
    if (!error) loadData()
  }

  const done = goals.filter(g => g.is_done).length
  const total = goals.length
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  if (loading || !profile) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>

  const r = 54, circumference = 2 * Math.PI * r

  return (
    <AppLayout profile={profile}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">Мои цели на месяц</h1>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {MONTHS.map((m, i) => (
            <button
              key={i}
              onClick={() => setMonth(i + 1)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                month === i + 1 ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {total > 0 && (
          <div className="card flex items-center gap-6">
            <svg width="128" height="128" viewBox="0 0 128 128">
              <circle cx="64" cy="64" r={r} fill="none" stroke="#f3f4f6" strokeWidth="10" />
              <circle
                cx="64" cy="64" r={r} fill="none" stroke="#3b82f6" strokeWidth="10"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - pct / 100)}
                strokeLinecap="round"
                transform="rotate(-90 64 64)"
                style={{ transition: 'stroke-dashoffset 0.5s' }}
              />
              <text x="64" y="64" textAnchor="middle" dominantBaseline="middle" className="text-2xl font-bold fill-gray-900" fontSize="22" fontWeight="bold" fill="#111827">{pct}%</text>
            </svg>
            <div>
              <p className="text-3xl font-bold text-gray-900">{done} / {total}</p>
              <p className="text-gray-500">целей выполнено</p>
              <p className="text-sm text-gray-400 mt-1">{MONTHS[month - 1]} {year}</p>
            </div>
          </div>
        )}

        <div className="card">
          <h2 className="font-semibold text-gray-900 mb-4">Список целей — {MONTHS[month - 1]} {year}</h2>
          {goals.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Target size={40} className="mx-auto mb-2 text-gray-300" />
              <p>Целей на этот месяц пока нет</p>
              <p className="text-sm mt-1">Администратор добавит цели скоро</p>
            </div>
          ) : (
            <div className="space-y-3">
              {goals.map((goal) => (
                <div
                  key={goal.id}
                  onClick={() => toggleGoal(goal)}
                  className={`flex items-start gap-4 p-4 rounded-lg border cursor-pointer transition-all ${
                    goal.is_done ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {goal.is_done
                    ? <CheckCircle2 size={22} className="text-green-500 mt-0.5 flex-shrink-0" />
                    : <Circle size={22} className="text-gray-300 mt-0.5 flex-shrink-0" />
                  }
                  <div className="flex-1">
                    <p className={`font-medium ${goal.is_done ? 'line-through text-gray-400' : 'text-gray-900'}`}>{goal.title}</p>
                    {goal.description && <p className="text-sm text-gray-500 mt-1">{goal.description}</p>}
                    {goal.done_at && <p className="text-xs text-green-600 mt-1">Выполнено {new Date(goal.done_at).toLocaleDateString('ru-RU')}</p>}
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
