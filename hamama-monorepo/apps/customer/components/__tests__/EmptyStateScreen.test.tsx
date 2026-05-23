/**
 * EmptyStateScreen unit tests — Story 10.4
 *
 * The component now lives in @hamama/ui and is re-exported from this path.
 * Covers all five variants: no-shops, no-results, no-history, merchant-no-earnings, offline.
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { EmptyStateScreen } from '../EmptyStateScreen'

describe('EmptyStateScreen', () => {
  // ── no-shops ─────────────────────────────────────────────────────────────

  it('renders no-shops variant with CTA', () => {
    const onAction = jest.fn()
    const { getByText } = render(
      <EmptyStateScreen variant="no-shops" onAction={onAction} />,
    )

    expect(getByText('محلاتك الحقيقية جاية قريباً')).toBeTruthy()
    expect(getByText('بلّغني لما يفتح محلات')).toBeTruthy()
  })

  // ── no-results ────────────────────────────────────────────────────────────

  it('renders no-results variant with query — AC2 copy', () => {
    const { getByText } = render(
      <EmptyStateScreen variant="no-results" query="شوكولاتة" />,
    )

    expect(getByText("مفيش نتايج لـ 'شوكولاتة'")).toBeTruthy()
  })

  it('renders no-results fallback copy when no query provided', () => {
    const { getByText } = render(<EmptyStateScreen variant="no-results" />)

    expect(getByText('مفيش نتايج — جرب كلمة تانية')).toBeTruthy()
  })

  it('no-results shows مسح البحث CTA and calls onAction — AC2', () => {
    const onAction = jest.fn()
    const { getByText } = render(
      <EmptyStateScreen variant="no-results" query="عيش" onAction={onAction} />,
    )

    fireEvent.press(getByText('مسح البحث'))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  // ── no-history ────────────────────────────────────────────────────────────

  it('renders no-history variant with AC1 copy', () => {
    const { getByText } = render(<EmptyStateScreen variant="no-history" />)

    expect(getByText('لسه ماطلبتش حاجة - اطلب دلوقتي!')).toBeTruthy()
  })

  it('no-history shows تسوق الآن CTA and calls onAction — AC1', () => {
    const onAction = jest.fn()
    const { getByText } = render(
      <EmptyStateScreen variant="no-history" onAction={onAction} />,
    )

    fireEvent.press(getByText('تسوق الآن'))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  // ── merchant-no-earnings ──────────────────────────────────────────────────

  it('renders merchant-no-earnings with AC3 copy and no CTA', () => {
    const { getByText, queryByTestId } = render(
      <EmptyStateScreen variant="merchant-no-earnings" />,
    )

    expect(getByText('مفيش أوردرات النهارده لسه - استنى الطلبات!')).toBeTruthy()
    expect(queryByTestId('empty-state-cta')).toBeNull()
  })

  it('merchant-no-earnings CTA is absent even when onAction provided — AC3', () => {
    const onAction = jest.fn()
    const { queryByTestId } = render(
      <EmptyStateScreen variant="merchant-no-earnings" onAction={onAction} />,
    )

    expect(queryByTestId('empty-state-cta')).toBeNull()
  })

  // ── offline ───────────────────────────────────────────────────────────────

  it('renders offline variant with AC4 copy', () => {
    const { getByText } = render(<EmptyStateScreen variant="offline" />)

    expect(getByText('مفيش إنترنت - تحقق من الاتصال')).toBeTruthy()
  })

  it('offline shows حاول تاني retry button and calls onAction — AC4', () => {
    const onAction = jest.fn()
    const { getByText } = render(
      <EmptyStateScreen variant="offline" onAction={onAction} />,
    )

    fireEvent.press(getByText('حاول تاني'))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  // ── Generic CTA behaviour ─────────────────────────────────────────────────

  it('calls onAction when CTA button pressed', () => {
    const onAction = jest.fn()
    const { getByText } = render(
      <EmptyStateScreen variant="no-shops" onAction={onAction} />,
    )

    fireEvent.press(getByText('بلّغني لما يفتح محلات'))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('does not render CTA when onAction is not provided', () => {
    const { queryByTestId } = render(<EmptyStateScreen variant="no-shops" />)

    expect(queryByTestId('empty-state-cta')).toBeNull()
  })

  // ── Accessibility ─────────────────────────────────────────────────────────

  it('container has accessibilityRole=alert — AC6', () => {
    const { getByTestId } = render(<EmptyStateScreen variant="no-history" />)

    const container = getByTestId('empty-state-screen')
    expect(container.props.accessibilityRole).toBe('alert')
  })

  it('CTA button has Arabic accessibilityLabel matching visible text — AC6', () => {
    const { getByTestId } = render(
      <EmptyStateScreen variant="offline" onAction={jest.fn()} />,
    )

    const cta = getByTestId('empty-state-cta')
    expect(cta.props.accessibilityLabel).toBe('حاول تاني')
  })
})
