/**
 * Mock for multer — prevents module resolution issues in Jest E2E tests.
 */
const memoryStorage = () => ({})
const diskStorage = () => ({})

const multer = Object.assign(
  () => ({
    single: () => (req: any, res: any, next: any) => next(),
    array: () => (req: any, res: any, next: any) => next(),
    fields: () => (req: any, res: any, next: any) => next(),
    none: () => (req: any, res: any, next: any) => next(),
    any: () => (req: any, res: any, next: any) => next(),
  }),
  { memoryStorage, diskStorage },
)

export = multer
