import {useEffect, useState} from 'react'
import {useWindowDimensions, View} from 'react-native'
import {useNavigation} from '@react-navigation/native'

import {useSession} from '#/state/session'
import {DesktopFeeds} from '#/view/shell/desktop/Feeds'
import {DesktopSearch} from '#/view/shell/desktop/Search'
import {SidebarTrendingTopics} from '#/view/shell/desktop/SidebarTrendingTopics'
import {atoms as a, useGutters, useLayoutBreakpoints, web} from '#/alf'
import {AppLanguageDropdown} from '#/components/AppLanguageDropdown'
import {CENTER_COLUMN_OFFSET} from '#/components/Layout'
import {Portal} from '#/components/Portal'
import {ProgressGuideList} from '#/components/ProgressGuide/List'
import {SunabaNotice} from '#/components/SunabaNotice'
import {
  APP_QR_CARD_MARGIN,
  APP_QR_CARD_WIDTH,
  AppQrCard,
} from '#/features/appQrCard'
import {SidebarLiveEventFeedsBanner} from '#/features/liveEvents/components/SidebarLiveEventFeedsBanner'

function useWebQueryParams() {
  const navigation = useNavigation()
  const [params, setParams] = useState<Record<string, string>>({})

  useEffect(() => {
    return navigation.addListener('state', e => {
      try {
        const {state} = e.data
        const lastRoute = state.routes[state.routes.length - 1]
        setParams(lastRoute.params)
      } catch (err) {}
    })
  }, [navigation, setParams])

  return params
}

export function DesktopRightNav({
  routeName,
  routeParams,
}: {
  routeName: string
  routeParams?: object
}) {
  const {hasSession} = useSession()
  const gutters = useGutters(['base', 0, 'base', 'wide'])
  const isSearchScreen = routeName === 'Search'
  const isMessagesRelatedScreen = routeName.startsWith('Messages')
  const webqueryParams = useWebQueryParams()
  const searchQuery = webqueryParams?.q
  const showExploreScreenDuplicatedContent =
    !isSearchScreen || (isSearchScreen && !!searchQuery)
  const {rightNavVisible, centerColumnOffset, leftNavMinimal} =
    useLayoutBreakpoints()
  const {width: windowWidth} = useWindowDimensions()
  const [height, setHeight] = useState(0)

  if (!rightNavVisible || isMessagesRelatedScreen) {
    return null
  }

  const width = centerColumnOffset ? 250 : 300
  const translateX = 300 + (centerColumnOffset ? CENTER_COLUMN_OFFSET : 0)
  const outerWidth = width + gutters.paddingLeft + 2

  /*
   * The app QR card is fixed to the viewport corner. When it's horizontally
   * over this sidebar it must fit below the sidebar's content. Ignores the
   * scrollbar offset, which is only non-zero while a modal is open.
   */
  const right = windowWidth / 2 + translateX + outerWidth
  const qrCardOverlaps =
    windowWidth - APP_QR_CARD_MARGIN - APP_QR_CARD_WIDTH < right

  return (
    <View
      onLayout={e => setHeight(e.nativeEvent.layout.height)}
      style={[
        gutters,
        a.gap_lg,
        a.pr_2xs,
        web({
          position: 'fixed',
          left: '50%',
          transform: [{translateX}, ...a.scrollbar_offset.transform],
          /**
           * Compensate for the right padding above (2px) to retain intended width.
           */
          width: outerWidth,
          maxHeight: '100vh',
        }),
      ]}>
      {!isSearchScreen && <DesktopSearch />}

      {hasSession && (
        <>
          <DesktopFeeds />
          <ProgressGuideList />
        </>
      )}

      {showExploreScreenDuplicatedContent && <SidebarLiveEventFeedsBanner />}
      {showExploreScreenDuplicatedContent && <SidebarTrendingTopics />}

      <SunabaNotice />

      {!hasSession && leftNavMinimal && (
        <View style={[a.w_full, {height: 32}]}>
          <AppLanguageDropdown />
        </View>
      )}

      {/* Portaled out of this view, whose transform would anchor `fixed` */}
      <Portal>
        <AppQrCard
          routeName={routeName}
          routeParams={routeParams}
          avoidTop={qrCardOverlaps ? height - gutters.paddingBottom : 0}
          aboveBottomBar={leftNavMinimal}
        />
      </Portal>
    </View>
  )
}
