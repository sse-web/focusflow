package sse.focusflow.app.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.*
import androidx.compose.ui.platform.LocalContext
import sse.focusflow.app.TaskViewModel
import sse.focusflow.app.focus.FocusService

@Composable
fun AppNav(vm: TaskViewModel = viewModel()) {
    val ctx = LocalContext.current
    val nav = rememberNavController()
    val snack = remember { SnackbarHostState() }
    val items = listOf(
        Triple("home", "Home", Icons.Default.Home),
        Triple("tasks", "Tasks", Icons.Default.CheckCircle),
        Triple("focus", "Focus", Icons.Default.Timer),
        Triple("shield", "Shield", Icons.Default.Shield),
        Triple("stats", "Analytics", Icons.Default.BarChart)
    )
    val cur = nav.currentBackStackEntryAsState().value?.destination?.route
    Scaffold(
        snackbarHost = { SnackbarHost(snack) },
        bottomBar = {
            NavigationBar {
                items.forEach { (route, label, icon) ->
                    NavigationBarItem(
                        selected = cur == route,
                        onClick = {
                            nav.navigate(route) {
                                popUpTo(nav.graph.findStartDestination().id) { saveState = true }
                                launchSingleTop = true; restoreState = true
                            }
                        },
                        icon = { Icon(icon, label) }, label = { Text(label) }
                    )
                }
            }
        }
    ) { pad ->
        NavHost(nav, "home", Modifier.padding(pad)) {
            composable("home") {
                HomeScreen(vm, { id ->
                    vm.activeTaskId.value = id
                    FocusService.send(ctx, FocusService.ACTION_START)
                    nav.navigate("focus")
                }, { nav.navigate("account") }) { nav.navigate("focus") }
            }
            composable("tasks") { TasksScreen(vm, snack) { id ->
                vm.activeTaskId.value = id
                FocusService.send(ctx, FocusService.ACTION_START)
                nav.navigate("focus")
            } }
            composable("focus") { FocusScreen(vm) { nav.navigate("shield") } }
            composable("shield") { ShieldScreen() }
            composable("stats") { StatsScreen(vm) }
            composable("account") { AccountScreen { nav.popBackStack() } }
        }
    }
}

@Composable
fun ComingSoon(title: String, step: String) {
    Column(Modifier.fillMaxSize().padding(32.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(title, style = MaterialTheme.typography.headlineSmall)
        Text("Arrives in $step", color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
