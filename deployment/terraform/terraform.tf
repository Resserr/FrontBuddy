terraform {
  required_providers {
    azurerm = {
        version = "=5.6.0",
        source = "hashicorp/azurerm"
    }
  }
  required_version = ">=1.16.0"
}

provider "azurerm" {
  features {}
  subscription_id = "d519dbb2-db6c-4012-b9b7-be5955a68f62"
}