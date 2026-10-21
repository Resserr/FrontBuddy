resource "azurerm_resource_group" "resource_group" {
  name = "${local.resource_group_name}-${var.environment_name}"
  location = "${var.resource_location}"
  tags = "${local.tags}"
}