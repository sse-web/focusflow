package expo.modules.focusguard

/**
 * The 18+ website filter (Full edition). A site is blocked if its name is on the list, if its name contains one of the
 * keywords, or if the address shown in the browser contains one. It cannot catch everything, and a few ordinary sites
 * may be caught by mistake; the list is meant to be extended over time.
 */
object Adult {
    private val DOMAINS = setOf(
        "redtube.com", "youporn.com", "spankbang.com", "eporner.com", "tube8.com", "beeg.com", "tnaflix.com", "txxx.com", "hclips.com",
        "thumbzilla.com", "motherless.com", "brazzers.com", "bangbros.com", "realitykings.com", "naughtyamerica.com", "mofos.com",
        "chaturbate.com", "stripchat.com", "bongacams.com", "livejasmin.com", "cam4.com", "myfreecams.com", "camsoda.com",
        "onlyfans.com", "fansly.com", "e-hentai.org", "nhentai.net", "hanime.tv", "fakku.net", "sex.com", "4tube.com", "drtuber.com",
        "sunporno.com", "nuvid.com", "daftsex.com", "fapello.com", "erome.com", "rule34.xxx", "xtube.com", "tubegalore.com",
        "fuq.com", "vporn.com", "slutload.com", "camwhores.tv", "javhd.com", "xvideos.com", "xnxx.com", "xhamster.com", "pornhub.com",
        "literotica.com", "adultfriendfinder.com", "ashleymadison.com", "dirtyroulette.com", "omegle.tv"
    )

    /** Words that, inside a website name or address, mark adult content. Short or common words are left out on purpose. */
    private val KEYWORDS = listOf(
        "porn", "xxx", "hentai", "xvideo", "xnxx", "xhamster", "nsfw", "onlyfans", "camgirl", "livesex", "sexcam", "sexvideo",
        "sexchat", "erotic", "nudes", "milf", "fetish", "bdsm", "escort", "hookup", "stripchat", "chaturbate", "redtube", "youporn"
    )

    fun matches(host: String, address: String): Boolean {
        if (DOMAINS.any { host == it || host.endsWith(".$it") }) return true
        val h = host.lowercase()
        val a = address.lowercase()
        return KEYWORDS.any { h.contains(it) || a.contains(it) }
    }
}
