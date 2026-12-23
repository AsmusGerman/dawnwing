import type { Answer, Person } from './demo.model'

const CREW: Person[] = [
  { id: 1, name: 'Amelia', job: 'Pilot' },
  { id: 2, name: 'Bessie', job: 'Navigator' },
  { id: 3, name: 'Jorge', job: 'Mechanic' },
]

export async function fetchCrew(answer: Answer): Promise<Person[]> {
  if (answer === 'loading') return new Promise(() => {})
  if (answer === 'failed') throw new Error('The tower does not answer')
  return answer === 'ready' ? CREW : []
}
