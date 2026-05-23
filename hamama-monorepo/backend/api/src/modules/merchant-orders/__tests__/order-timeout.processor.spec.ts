import { Test, TestingModule } from '@nestjs/testing'
import { Job } from 'bullmq'
import { OrderTimeoutProcessor } from '../order-timeout.processor'
import { PrismaService } from '../../../prisma/prisma.service'

const makePrisma = (overrides: Record<string, unknown> = {}) => ({
  order: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  orderStatusHistory: {
    create: jest.fn(),
  },
  $transaction: jest.fn(),
  ...overrides,
})

function makeJob(orderId: string): Job {
  return { data: { orderId } } as Job
}

describe('OrderTimeoutProcessor', () => {
  let processor: OrderTimeoutProcessor
  let prisma: ReturnType<typeof makePrisma>

  beforeEach(async () => {
    prisma = makePrisma()

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderTimeoutProcessor,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile()

    processor = module.get(OrderTimeoutProcessor)
  })

  it('cancels a pending order and writes status history', async () => {
    prisma.order.findUnique.mockResolvedValue({ id: 'ord-1', status: 'pending', neighborhoodId: 'n-1' })

    // Capture the transaction callback and execute it
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<void>) => {
      const tx = {
        order: { update: jest.fn() },
        orderStatusHistory: { create: jest.fn() },
      }
      await cb(tx)
      // Verify the calls inside the transaction
      expect(tx.order.update).toHaveBeenCalledWith({
        where: { id: 'ord-1' },
        data: { status: 'cancelled' },
      })
      expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'ord-1',
          fromStatus: 'pending',
          toStatus: 'cancelled',
          changedBy: 'system',
        }),
      })
    })

    await processor.process(makeJob('ord-1'))

    expect(prisma.$transaction).toHaveBeenCalled()
  })

  it('no-ops if order is already accepted', async () => {
    prisma.order.findUnique.mockResolvedValue({ id: 'ord-2', status: 'accepted', neighborhoodId: 'n-1' })

    await processor.process(makeJob('ord-2'))

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('no-ops if order is already cancelled', async () => {
    prisma.order.findUnique.mockResolvedValue({ id: 'ord-3', status: 'cancelled', neighborhoodId: 'n-1' })

    await processor.process(makeJob('ord-3'))

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('no-ops if order not found', async () => {
    prisma.order.findUnique.mockResolvedValue(null)

    await processor.process(makeJob('ord-missing'))

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
})
