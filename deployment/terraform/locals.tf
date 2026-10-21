locals {
    resource_prefix                       = "front-buddy"
    resource_group_name                   = "${local.resource_prefix}-rg"
    tags                                  = { env : var.environment_name }
}