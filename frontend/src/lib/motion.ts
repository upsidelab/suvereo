const enter = "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:ease-enter"
const exit =
  "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-fast data-[state=closed]:ease-exit"

export const overlayMotion = `${enter} data-[state=open]:duration-moderate ${exit}`

// The from-top and from-left classes put a bare minus before the value, which breaks on a variable.
export const popoverMotion = `${enter} data-[state=open]:duration-base data-[state=open]:zoom-in-enter ${exit} data-[state=closed]:zoom-out-enter data-[side=bottom]:slide-in-from-bottom-[calc(var(--distance-sm)*-1)] data-[side=left]:slide-in-from-right-sm data-[side=right]:slide-in-from-right-[calc(var(--distance-sm)*-1)] data-[side=top]:slide-in-from-bottom-sm`

export const tooltipMotion =
  "animate-in fade-in-0 zoom-in-enter duration-base ease-enter data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-enter data-[state=closed]:duration-fast data-[state=closed]:ease-exit data-[side=bottom]:slide-in-from-bottom-[calc(var(--distance-xs)*-1)] data-[side=left]:slide-in-from-right-xs data-[side=right]:slide-in-from-right-[calc(var(--distance-xs)*-1)] data-[side=top]:slide-in-from-bottom-xs"

// The dialog is centred with a -50% translate, so its keyframes start and end from that offset.
export const dialogMotion = `${overlayMotion} data-[state=open]:zoom-in-enter data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-bottom-[calc(var(--distance-md)-50%)] data-[state=closed]:zoom-out-enter data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-1/2`
