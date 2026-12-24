export const defaultInputs = { mode: 'bus', attendants: 1, trips: 2, stay_type: 'dharamshala', extra_days: 2, food_per_day: 300, wage_per_day: 450, earners: 1 }
export type Inputs = typeof defaultInputs
export function loadInputs(A?: any): Inputs {
  try { const s = sessionStorage.getItem('bs_inputs'); if (s) return { ...defaultInputs, ...JSON.parse(s) } } catch {}
  if (A) return { ...defaultInputs, attendants: A.attendants.value, trips: A.travel.trips, extra_days: A.extra_days_outside_hospital.value, food_per_day: A.food_per_person_per_day.value, wage_per_day: A.lost_wage_per_day.value }
  return defaultInputs
}
export const saveInputs = (i: Inputs) => sessionStorage.setItem('bs_inputs', JSON.stringify(i))
export const defaultWeights = { cost: 0.4, distance: 0.3, specialty: 0.2, emergency: 0.1 }
export type Weights = typeof defaultWeights
export const loadWeights = (): Weights => { try { return { ...defaultWeights, ...JSON.parse(sessionStorage.getItem('bs_weights') || '{}') } } catch { return defaultWeights } }
export const saveWeights = (w: Weights) => sessionStorage.setItem('bs_weights', JSON.stringify(w))
export const saveDraft = (d: any) => sessionStorage.setItem('bs_plan_draft', JSON.stringify(d))
export const loadDraft = () => { try { return JSON.parse(sessionStorage.getItem('bs_plan_draft') || 'null') } catch { return null } }
