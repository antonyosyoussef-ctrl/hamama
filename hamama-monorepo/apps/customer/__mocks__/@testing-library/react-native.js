/**
 * @testing-library/react-native stub using react-test-renderer properly.
 *
 * Hooks require a real React tree — we use react-test-renderer.create()
 * so that React's internal dispatcher is initialised before calling the hook.
 */
'use strict'

const React = require('react')
const ReactTestRenderer = require('react-test-renderer')

// ─── Tree traversal helpers ────────────────────────────────────────────────────

function findAllInstances(instance, predicate, results) {
  if (!instance) return
  if (predicate(instance)) results.push(instance)
  const children = instance.props && instance.props.children
  if (!children) return
  const list = Array.isArray(children) ? children : [children]
  for (const child of list) {
    if (child && typeof child === 'object' && child.props !== undefined) {
      findAllInstances(child, predicate, results)
    }
  }
}

function findByTestId(rootInstance, testID) {
  // Use react-test-renderer's findAll
  try {
    const all = rootInstance.findAll(
      (node) => node.props && node.props.testID === testID,
      { deep: true },
    )
    return all.length > 0 ? all[0] : undefined
  } catch {
    return undefined
  }
}

function textMatches(ch, text) {
  if (text instanceof RegExp) {
    if (typeof ch === 'string') return text.test(ch)
    if (Array.isArray(ch)) return text.test(ch.join(''))
    return false
  }
  if (typeof ch === 'string') return ch === text
  if (Array.isArray(ch)) return ch.join('') === text
  return false
}

function findByText(rootInstance, text) {
  try {
    const all = rootInstance.findAll(
      (node) => {
        // Check children (string nodes)
        const ch = node.props && node.props.children
        return textMatches(ch, text)
      },
      { deep: true },
    )
    return all.length > 0 ? all[0] : undefined
  } catch {
    return undefined
  }
}

// ─── render ────────────────────────────────────────────────────────────────────

function findByRole(rootInstance, role, options) {
  const name = options && options.name
  try {
    const all = rootInstance.findAll(
      (node) => {
        if (!node.props) return false
        if (node.props.accessibilityRole !== role) return false
        if (name !== undefined && name !== null) {
          // match against accessibilityLabel or button text children
          const label = node.props.accessibilityLabel
          if (label !== undefined) return label === name
          // fallback: check text children
          const ch = node.props.children
          if (typeof ch === 'string') return ch === name
          if (Array.isArray(ch)) return ch.join('') === name
          return false
        }
        return true
      },
      { deep: true },
    )
    return all.length > 0 ? all[0] : undefined
  } catch {
    return undefined
  }
}

function findByAccessibilityLabel(rootInstance, label) {
  try {
    const all = rootInstance.findAll(
      (node) => node.props && node.props.accessibilityLabel === label,
      { deep: true },
    )
    return all.length > 0 ? all[0] : undefined
  } catch {
    return undefined
  }
}

function findAllByRole(rootInstance, role) {
  try {
    // Collect all matching nodes, then de-duplicate by keeping only the
    // outermost match (i.e., skip nodes whose nearest ancestor also matches).
    // This prevents each TouchableOpacity from appearing 5× in the tree.
    const all = rootInstance.findAll(
      (node) => node.props && node.props.accessibilityRole === role,
      { deep: true },
    )
    // Filter: keep only nodes that don't have a parent with the same role
    return all.filter((node) => {
      try {
        const parent = node.parent
        return !parent || !(parent.props && parent.props.accessibilityRole === role)
      } catch {
        return true
      }
    })
  } catch {
    return []
  }
}

function render(element) {
  let renderer
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(element)
  })

  const root = renderer.root

  return {
    getAllByRole(role) {
      const found = findAllByRole(root, role)
      if (!found.length) throw new Error(`Unable to find any element with role: ${role}`)
      return found
    },
    queryAllByRole(role) {
      return findAllByRole(root, role)
    },
    getByAccessibilityLabel(label) {
      const found = findByAccessibilityLabel(root, label)
      if (!found) throw new Error(`Unable to find element with accessibilityLabel: ${label}`)
      return found
    },
    queryByAccessibilityLabel(label) {
      return findByAccessibilityLabel(root, label) || null
    },
    getByTestId(id) {
      const found = findByTestId(root, id)
      if (!found) throw new Error(`Unable to find element with testID: ${id}`)
      return found
    },
    queryByTestId(id) {
      return findByTestId(root, id) || null
    },
    getByRole(role, options) {
      const found = findByRole(root, role, options)
      if (!found) throw new Error(`Unable to find element with role: ${role}${options && options.name ? `, name: ${options.name}` : ''}`)
      return found
    },
    queryByRole(role, options) {
      return findByRole(root, role, options) || null
    },
    getByText(text) {
      const found = findByText(root, text)
      if (!found) throw new Error(`Unable to find element with text: ${text}`)
      return found
    },
    queryByText(text) {
      return findByText(root, text) || null
    },
    getAllByText(text) {
      try {
        return root.findAll(
          (node) => {
            const ch = node.props && node.props.children
            if (typeof ch === 'string' && ch === text) return true
            if (Array.isArray(ch) && ch.join('') === text) return true
            return false
          },
          { deep: true },
        )
      } catch {
        return []
      }
    },
    findByText: async (text) => findByText(root, text),
    unmount: () => renderer.unmount(),
    rerender: (newElement) => {
      ReactTestRenderer.act(() => { renderer.update(newElement) })
    },
    toJSON: () => renderer.toJSON(),
    debug: () => console.log(renderer.toJSON()),
    UNSAFE_getAllByType(type) {
      try {
        return root.findAllByType(type, { deep: true })
      } catch {
        return []
      }
    },
    UNSAFE_getByType(type) {
      const all = root.findAllByType(type, { deep: true })
      if (!all.length) throw new Error(`Unable to find element with type: ${String(type)}`)
      return all[0]
    },
  }
}

// ─── renderHook ────────────────────────────────────────────────────────────────

function renderHook(callback, options) {
  const initialProps = options && options.initialProps
  const Wrapper = options && options.wrapper

  let result

  function TestComponent(props) {
    result = callback(props)
    return null
  }

  function buildElement(props) {
    const inner = React.createElement(TestComponent, props)
    return Wrapper ? React.createElement(Wrapper, null, inner) : inner
  }

  let renderer
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(buildElement(initialProps))
  })

  return {
    result: {
      get current() { return result },
    },
    rerender: (newProps) => {
      ReactTestRenderer.act(() => {
        renderer.update(buildElement(newProps || initialProps))
      })
    },
    unmount: () => {
      ReactTestRenderer.act(() => {
        renderer.unmount()
      })
    },
  }
}

// ─── act ───────────────────────────────────────────────────────────────────────

async function act(callback) {
  await ReactTestRenderer.act(async () => {
    await callback()
  })
}

// ─── fireEvent ─────────────────────────────────────────────────────────────────

const fireEvent = function fireEvent(element, eventName, ...args) {
  const handler = element && element.props && element.props[eventName]
  if (typeof handler === 'function') {
    ReactTestRenderer.act(() => {
      handler(...args)
    })
  } else {
    throw new TypeError(
      `fireEvent: element has no ${eventName} prop. Props: ${JSON.stringify(
        Object.keys((element && element.props) || {}),
      )}`,
    )
  }
}

fireEvent.press = function press(element) {
  const onPress = element && element.props && element.props.onPress
  if (typeof onPress === 'function') {
    ReactTestRenderer.act(() => {
      onPress()
    })
  } else {
    throw new TypeError(
      `fireEvent.press: element has no onPress prop. Props: ${JSON.stringify(
        Object.keys((element && element.props) || {}),
      )}`,
    )
  }
}

fireEvent.changeText = function changeText(element, text) {
  const onChangeText = element && element.props && element.props.onChangeText
  if (typeof onChangeText === 'function') {
    ReactTestRenderer.act(() => {
      onChangeText(text)
    })
  }
}

// ─── waitFor ───────────────────────────────────────────────────────────────────

async function waitFor(callback, options = {}) {
  const timeout = (options && options.timeout) || 4000
  const interval = (options && options.interval) || 50
  const deadline = Date.now() + timeout
  let lastError
  while (Date.now() < deadline) {
    try {
      await ReactTestRenderer.act(async () => {})
      const result = callback()
      if (result && typeof result.then === 'function') {
        await result
      }
      return result
    } catch (err) {
      lastError = err
      await new Promise((resolve) => setTimeout(resolve, interval))
    }
  }
  throw lastError
}

module.exports = { renderHook, act, render, fireEvent, waitFor }

