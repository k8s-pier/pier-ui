import { useState } from 'react'
import type { SleepSchedule, SleepScheduleIn, SleepWindow } from '../api/cluster-hooks'
import { dateTime } from '../format'

type Day = SleepWindow['days'][number]

const DAYS: Array<[Day, string]> = [
  ['mon', 'пн'],
  ['tue', 'вт'],
  ['wed', 'ср'],
  ['thu', 'чт'],
  ['fri', 'пт'],
  ['sat', 'сб'],
  ['sun', 'вс'],
]

/** Обычное расписание для начала: ночи будней и выходные целиком. */
const STARTER: SleepWindow[] = [
  { days: ['mon', 'tue', 'wed', 'thu', 'fri'], from: '20:00', to: '08:00' },
  { days: ['sat', 'sun'], from: '00:00', to: '24:00' },
]

function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

interface Props {
  schedule: SleepSchedule | null
  saving: boolean
  onSave: (body: SleepScheduleIn | null) => void
}

/** Окна сна: дни недели, начало и конец в местном времени выбранного часового пояса. */
export function ScheduleEditor({ schedule, saving, onSave }: Props) {
  const [timezone, setTimezone] = useState(schedule?.timezone ?? localZone())
  const [enabled, setEnabled] = useState(schedule?.enabled ?? true)
  const [windows, setWindows] = useState<SleepWindow[]>(schedule?.windows ?? STARTER)

  function change(index: number, patch: Partial<SleepWindow>) {
    setWindows(windows.map((w, i) => (i === index ? { ...w, ...patch } : w)))
  }

  function toggle(index: number, day: Day) {
    const days = windows[index].days
    change(index, { days: days.includes(day) ? days.filter((d) => d !== day) : [...days, day] })
  }

  const valid = windows.length > 0 && windows.every((w) => w.days.length > 0) && timezone !== ''

  return (
    <div className="schedule">
      {schedule?.next && (
        <p className="hint">
          Ближайшее действие: {schedule.next.action === 'sleep' ? 'сон' : 'пробуждение'}{' '}
          {dateTime(schedule.next.at)}. Настроил {schedule.set_by}.
        </p>
      )}
      {!schedule && <p className="hint">Расписания нет. Ниже образец, его можно изменить.</p>}

      {windows.map((window, index) => (
        <fieldset key={index} className="window">
          <legend>Окно сна {index + 1}</legend>
          <div className="days">
            {DAYS.map(([day, label]) => (
              <label key={day} className="day">
                <input
                  type="checkbox"
                  checked={window.days.includes(day)}
                  onChange={() => toggle(index, day)}
                />
                {label}
              </label>
            ))}
          </div>
          <label className="inline">
            с
            <input
              type="time"
              value={window.from}
              onChange={(event) => change(index, { from: event.target.value })}
              required
            />
          </label>
          <label className="inline">
            до
            <input
              value={window.to}
              onChange={(event) => change(index, { to: event.target.value })}
              pattern="(([01]\d|2[0-3]):[0-5]\d|24:00)"
              size={5}
              required
            />
          </label>
          <button
            type="button"
            className="quiet"
            onClick={() => setWindows(windows.filter((_, i) => i !== index))}
          >
            Убрать
          </button>
        </fieldset>
      ))}
      <p className="hint">
        Если конец не позже начала, окно заканчивается на следующий день. Конец суток записывается
        как 24:00.
      </p>
      <button
        type="button"
        onClick={() => setWindows([...windows, { days: ['mon'], from: '20:00', to: '08:00' }])}
      >
        Добавить окно
      </button>

      <label>
        Часовой пояс
        <input value={timezone} onChange={(event) => setTimezone(event.target.value)} />
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        Расписание включено
      </label>

      <div className="buttons">
        <button
          type="button"
          className="primary"
          disabled={!valid || saving}
          onClick={() => onSave({ timezone, windows, enabled })}
        >
          Сохранить расписание
        </button>
        {schedule && (
          <button type="button" className="danger" disabled={saving} onClick={() => onSave(null)}>
            Убрать расписание
          </button>
        )}
      </div>
    </div>
  )
}
