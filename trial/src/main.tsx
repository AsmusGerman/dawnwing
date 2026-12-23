import { defineElement } from 'dawnwing'
import { TaskList } from './TaskList'

// From here on, any page can use <task-list heading="…">.
defineElement('task-list', TaskList, { props: { heading: { from: String, default: 'Tasks' } } })
