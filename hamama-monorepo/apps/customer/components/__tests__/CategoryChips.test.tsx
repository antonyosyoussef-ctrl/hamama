/**
 * CategoryChips unit tests — Story 3.3 AC4
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { CategoryChips } from '../CategoryChips'

describe('CategoryChips', () => {
  it('renders all 5 categories with correct labels', () => {
    const onPress = jest.fn()
    const { getByText } = render(<CategoryChips onPress={onPress} />)

    expect(getByText('ألبان')).toBeTruthy()
    expect(getByText('بقالة')).toBeTruthy()
    expect(getByText('صيدلية')).toBeTruthy()
    expect(getByText('خضار')).toBeTruthy()
    expect(getByText('أكل')).toBeTruthy()
  })

  it('calls onPress with correct category key on tap', () => {
    const onPress = jest.fn()
    const { getByText } = render(<CategoryChips onPress={onPress} />)

    fireEvent.press(getByText('ألبان'))
    expect(onPress).toHaveBeenCalledWith('dairy')

    fireEvent.press(getByText('بقالة'))
    expect(onPress).toHaveBeenCalledWith('grocery')

    fireEvent.press(getByText('صيدلية'))
    expect(onPress).toHaveBeenCalledWith('pharmacy')
  })
})
