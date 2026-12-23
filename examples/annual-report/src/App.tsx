import { component, provide, when } from 'dawnwing'
import { company } from './workbook/company.model'
import { createDesk, DeskContext } from './sheet/desk.store'
import { Report } from './report/Report'
import { Sheet } from './sheet/Sheet'
import { createWorkbook, WorkbookContext } from './workbook/workbook.store'
import styles from './App.css?scoped'

export const App = component(() => {
  const book = createWorkbook(company.sheets)
  provide(WorkbookContext, book)
  provide(DeskContext, createDesk(book))
  const worked = when(() => book.lastWork.get())

  return (
    <main class={styles}>
      <div class="top">
        <strong>
          {company.name}, annual report {company.year}
        </strong>
        <p role="status">
          <worked.yes>
            {(work) =>
              `${work.get().cells} cells calculated and the page updated in ${work.get().milliseconds.toFixed(1)} ms`
            }
          </worked.yes>
          <worked.no>Change a number, and watch what follows</worked.no>
        </p>
      </div>
      <div class="workbook">
        <Sheet />
      </div>
      <div class="report">
        <Report />
      </div>
    </main>
  )
})
