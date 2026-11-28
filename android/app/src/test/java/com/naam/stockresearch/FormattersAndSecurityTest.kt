package com.naam.stockresearch

import com.naam.stockresearch.core.security.SecurityGuard
import com.naam.stockresearch.utils.Formatters
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FormattersAndSecurityTest {
    @Test
    fun liveTradingRemainsDisabledByDefault() {
        assertFalse(SecurityGuard.LIVE_TRADING_ENABLED)
        assertTrue(SecurityGuard.PAPER_TRADING_ENABLED)
    }

    @Test
    fun symbolSanitizationAndPercentFormattingWork() {
        assertEquals("NSE:RELIANCE", SecurityGuard.sanitizeSymbol(" nse:reliance! "))
        assertEquals("+2.50%", Formatters.formatPct(2.5))
        assertEquals("-1.25%", Formatters.formatPct(-1.25))
    }
}
