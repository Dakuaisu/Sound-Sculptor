export function shouldSubmitPrompt({ key, shiftKey, nativeEvent }) {
  // Safari can report keyCode 229 instead of isComposing on the confirming Enter.
  return key === 'Enter' && !shiftKey && !nativeEvent?.isComposing && nativeEvent?.keyCode !== 229
}

export function isCurrentGeneration(request, activeRequest, startPath, currentPath) {
  return request === activeRequest && !request.signal.aborted && startPath === currentPath
}
