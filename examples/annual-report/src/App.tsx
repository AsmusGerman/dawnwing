import { component, css, provide, when } from 'dawnwing'
import { company } from './company'
import { createDesk, DeskContext } from './desk'
import { Report } from './report/Report'
import { Sheet } from './sheet/Sheet'
import { createWorkbook, WorkbookContext } from './workbook'

const styles = css`
  :scope {
    display: grid;
    grid-template: auto minmax(0, 1fr) / minmax(0, 11fr) minmax(0, 9fr);
    height: 100dvh;
  }
  .top {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.25rem 1.5rem;
    padding: 0.75rem 1rem;
    background: #17212b;
    color: white;
  }
  .top strong {
    font-size: 1rem;
  }
  .top p {
    margin: 0;
    font-size: 0.8125rem;
    color: #b9c6d1;
    font-variant-numeric: tabular-nums;
  }
  .report {
    overflow: auto;
    border-left: 1px solid #d5dce2;
  }
  @media (max-width: 64rem) {
    :scope {
      display: block;
      height: auto;
    }
    .workbook {
      display: grid;
      height: 65dvh;
    }
    .report {
      border: 0;
      border-top: 1px solid #d5dce2;
    }
  }
  @media (min-width: 64.01rem) {
    .workbook {
      display: grid;
      min-height: 0;
    }
  }
  @media print {
    :scope {
      display: block;
      height: auto;
    }
    .top,
    .workbook {
      display: none;
    }
    .report {
      overflow: visible;
      border: 0;
    }
  }
`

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
